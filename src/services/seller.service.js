'use strict';

const { SellerProfile, User, sequelize } = require('../models');
const createError = require('../utils/createError');
const logger = require('../utils/logger');


const getSellerProfileByUserId = async (userId) => {
  try {
    return await SellerProfile.findOne({
      where: { userId },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'role', 'createdAt'],
        },
      ],
    });
  } catch (error) {
    logger.error('seller.service.getSellerProfileByUserId.failed', {
      error: error.message,
      userId,
    });
    throw error;
  }
};

const setSellerStatus = async ({ userId, status }) => {
  const transaction = await sequelize.transaction();

  try {
    const profile = await SellerProfile.findOne({
      where: { userId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!profile) {
      throw createError('Profil vendeur introuvable', 404, 'SELLER_PROFILE_NOT_FOUND');
    }

    await profile.update({ status }, { transaction });

    await transaction.commit();
    return profile;
  } catch (error) {
    await transaction.rollback();
    logger.error('seller.service.setSellerStatus.failed', {
      error: error.message,
      userId,
      status,
    });
    throw error;
  }
};

const updateKyc = async ({ userId, cniNumber, rccm, cniDocumentUrl }) => {
  const transaction = await sequelize.transaction();

  try {
    const profile = await SellerProfile.findOne({
      where: { userId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!profile) {
      throw createError('Profil vendeur introuvable', 404, 'SELLER_PROFILE_NOT_FOUND');
    }

    const updateData = {
      cniNumber:    cniNumber    !== undefined ? cniNumber    : profile.cniNumber,
      rccm:         rccm         !== undefined ? rccm         : profile.rccm,
    };

    if (cniDocumentUrl) {
      updateData.cniDocumentUrl = cniDocumentUrl;
    }

    await profile.update(updateData, { transaction });

    await transaction.commit();
    return profile;
  } catch (error) {
    await transaction.rollback();
    logger.error('seller.service.updateKyc.failed', {
      error: error.message,
      userId,
    });
    throw error;
  }
};

module.exports = {
  getSellerProfileByUserId,
  setSellerStatus,
  updateKyc,
};