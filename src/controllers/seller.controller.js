'use strict';

const apiResponse = require('../utils/apiResponse');
const logger = require('../utils/logger');
const sellerService = require('../services/seller.service');

const updateKyc = async (req, res) => {
  try {
    const { cniNumber, rccm } = req.body;
    const cniDocumentUrl = req.file?.path || undefined;

    const profile = await sellerService.updateKyc({
      userId: req.user.id,
      cniNumber,
      rccm,
      cniDocumentUrl,
    });

    return apiResponse.success(res, profile, 'Informations KYC mises à jour avec succès', 200);
  } catch (error) {
    logger.error('seller.update_kyc.failed', {
      error: error.message,
      userId: req.user.id,
    });

    if (error.statusCode) {
      return apiResponse.error(res, error.message, error.statusCode);
    }

    return apiResponse.error(res, 'Erreur lors de la mise à jour des informations KYC', 500);
  }
};

const getDashboard = async (req, res) => {
  try {
    const profile = await sellerService.getSellerProfileByUserId(req.user.id);
    if (!profile) {
      return apiResponse.error(res, 'Profil vendeur introuvable', 404);
    }
    
    return apiResponse.success(res, { user: req.user, profile });
  } catch (error) {
    logger.error('seller.get_dashboard.failed', { error: error.message, userId: req.user.id });
    return apiResponse.error(res, 'Erreur lors de la récupération du dashboard', 500);
  }
};

module.exports = {
  updateKyc,
  getDashboard,
};