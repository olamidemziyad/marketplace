'use strict';


const { Op }     = require('sequelize');
const { Address } = require('../models');
const sequelize   = require('../config/database');
const { normalizeCameroonPhone } = require('../utils/cameroonPhone');
const logger      = require('../utils/logger');
const createError = require('../utils/createError');


/**
 * Construit l'objet de mise à jour en ignorant les champs undefined.
 */
const buildUpdatePayload = (fields, current) => {
  const payload = {};
  for (const [key, value] of Object.entries(fields)) {
    payload[key] = value !== undefined ? value : current[key];
  }
  return payload;
};


/**
 * Crée une adresse pour l'utilisateur.
 * Normalise le téléphone, auto-default si première adresse.
 */
const createAddress = async (userId, data) => {
  const {
    label, fullName, phone, line1, line2,
    city, landmark, deliveryMethod, region,
    country, isDefault, deliveryInstructions,
  } = data;

  // Normalisation téléphone
  const normalizedPhone = normalizeCameroonPhone(phone);
  if (!normalizedPhone) {
    throw createError(
      'Numéro invalide. Formats acceptés : +2376XXXXXXXX, 2376XXXXXXXX ou 6XXXXXXXX',
      400, 'INVALID_PHONE'
    );
  }

  const transaction = await sequelize.transaction();
  try {
    const existingCount = await Address.count({ where: { userId }, transaction });
    const shouldBeDefault = existingCount === 0 ? true : Boolean(isDefault);

    const address = await Address.create({
      userId,
      label,
      fullName,
      phone:                normalizedPhone,
      line1,
      line2:                line2 || null,
      city,
      landmark:             landmark || null,
      deliveryMethod:       deliveryMethod || 'home_delivery',
      region,
      country:              country || 'Cameroun',
      isDefault:            shouldBeDefault,
      deliveryInstructions: deliveryInstructions || null,
    }, { transaction });

    await transaction.commit();
    return address;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Toutes les adresses de l'utilisateur, default en premier.
 */
const getUserAddresses = async (userId) => {
  const addresses = await Address.findAll({
    where: { userId },
    order: [['isDefault', 'DESC'], ['createdAt', 'DESC']],
  });

  return { totalAddresses: addresses.length, addresses };
};

/**
 * Une adresse spécifique avec vérification d'ownership.
 */
const getAddressById = async (addressId, userId) => {
  const address = await Address.findOne({ where: { id: addressId, userId } });
  if (!address) throw createError('Adresse introuvable', 404, 'ADDRESS_NOT_FOUND');
  return address;
};


/**
 * Mise à jour partielle — seuls les champs fournis sont modifiés.
 */
const updateAddress = async (addressId, userId, data) => {
  const address = await Address.findOne({ where: { id: addressId, userId } });
  if (!address) throw createError('Adresse introuvable', 404, 'ADDRESS_NOT_FOUND');

  // Normalisation téléphone si fourni
  if (data.phone !== undefined) {
    const normalizedPhone = normalizeCameroonPhone(data.phone);
    if (!normalizedPhone) {
      throw createError(
        'Numéro invalide. Formats acceptés : +2376XXXXXXXX, 2376XXXXXXXX ou 6XXXXXXXX',
        400, 'INVALID_PHONE'
      );
    }
    data.phone = normalizedPhone;
  }

  const payload = buildUpdatePayload({
    label:                data.label,
    fullName:             data.fullName,
    phone:                data.phone,
    line1:                data.line1,
    line2:                data.line2,
    city:                 data.city,
    landmark:             data.landmark,
    deliveryMethod:       data.deliveryMethod,
    region:               data.region,
    country:              data.country,
    isDefault:            data.isDefault,
    deliveryInstructions: data.deliveryInstructions,
  }, address);

  if (data.isDefault !== undefined && data.isDefault !== address.isDefault) {
    const transaction = await sequelize.transaction();
    try {
      await address.update(payload, { transaction });
      await transaction.commit();
    } catch (err) {
      if (!transaction.finished) await transaction.rollback();
      throw err;
    }
  } else {
    await address.update(payload);
  }

  return address;
};


/**
 */
const setDefaultAddress = async (addressId, userId) => {
  const address = await Address.findOne({ where: { id: addressId, userId } });
  if (!address) throw createError('Adresse introuvable', 404, 'ADDRESS_NOT_FOUND');

  if (address.isDefault) return address; // déjà default → idempotent

  const transaction = await sequelize.transaction();
  try {
    await address.update({ isDefault: true }, { transaction });
    await transaction.commit();
    return address;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Soft delete (paranoid).
 */
const deleteAddress = async (addressId, userId) => {
  const address = await Address.findOne({ where: { id: addressId, userId } });
  if (!address) throw createError('Adresse introuvable', 404, 'ADDRESS_NOT_FOUND');

  const wasDefault = address.isDefault;

  const transaction = await sequelize.transaction();
  try {
    await address.destroy({ transaction }); // soft delete (paranoid)

    if (wasDefault) {
      const next = await Address.findOne({
        where: { userId },
        order: [['createdAt', 'ASC']],
        transaction,
      });
      if (next) await next.update({ isDefault: true }, { transaction });
    }

    await transaction.commit();
    return { wasDefault };
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Crée une adresse dans une transaction déjà ouverte (ex: checkout).
 * Pas de transaction interne — la transaction parente la couvre.
 * Appelé par order.service.js → _resolveOrCreateAddress()
 *
 * @param {string} userId
 * @param {object} data   - champs adresse déjà validés par le validator checkout
 * @param {object} transaction - transaction Sequelize active
 * @returns {Promise<Address>}
 */
const createAddressInTransaction = async (userId, data, transaction) => {
  const normalizedPhone = normalizeCameroonPhone(data.phone);
  if (!normalizedPhone) {
    throw createError(
      'Numéro invalide. Formats acceptés : +2376XXXXXXXX, 2376XXXXXXXX ou 6XXXXXXXX',
      400, 'INVALID_PHONE'
    );
  }

  return Address.create({
    userId,
    label:                data.label          || 'Checkout ' + new Date().toLocaleDateString(),
    fullName:             data.fullName,
    phone:                normalizedPhone,
    line1:                data.line1  || data.street, // compat checkout (street → line1)
    line2:                data.line2             || null,
    city:                 data.city,
    landmark:             data.landmark          || null,
    deliveryMethod:       data.deliveryMethod    || 'home_delivery',
    region:               data.region            || data.city,
    country:              data.country           || 'Cameroun',
    isDefault:            false,
    deliveryInstructions: data.deliveryInstructions || null,
  }, { transaction });
};


module.exports = {
  createAddress,
  getUserAddresses,
  getAddressById,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
  createAddressInTransaction,
};