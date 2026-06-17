'use strict';


const addressService = require('../services/address.service');
const apiResponse    = require('../utils/apiResponse');
const logger         = require('../utils/logger');


const handleError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : undefined
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


exports.createAddress = async (req, res) => {
  try {
    const address = await addressService.createAddress(req.user.id, req.body);
    return apiResponse.created(res, address, 'Adresse créée avec succès');
  } catch (error) {
    return handleError(res, error, 'address.create.failed');
  }
};

exports.getUserAddresses = async (req, res) => {
  try {
    const result = await addressService.getUserAddresses(req.user.id);
    return apiResponse.success(res, result, 'Adresses récupérées avec succès');
  } catch (error) {
    return handleError(res, error, 'address.get_user_addresses.failed');
  }
};

exports.getAddressById = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const address = await addressService.getAddressById(id, req.user.id);
    return apiResponse.success(res, address, 'Adresse récupérée avec succès');
  } catch (error) {
    return handleError(res, error, 'address.get_by_id.failed');
  }
};

exports.updateAddress = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const address = await addressService.updateAddress(id, req.user.id, req.body);
    return apiResponse.success(res, address, 'Adresse mise à jour avec succès');
  } catch (error) {
    return handleError(res, error, 'address.update.failed');
  }
};

exports.setDefaultAddress = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const address = await addressService.setDefaultAddress(id, req.user.id);
    return apiResponse.success(res, address, 'Adresse définie comme adresse par défaut');
  } catch (error) {
    return handleError(res, error, 'address.set_default.failed');
  }
};

exports.deleteAddress = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    await addressService.deleteAddress(id, req.user.id);
    return apiResponse.success(res, null, 'Adresse supprimée avec succès');
  } catch (error) {
    return handleError(res, error, 'address.delete.failed');
  }
};