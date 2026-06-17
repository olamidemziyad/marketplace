'use strict';


const apiResponse   = require('../utils/apiResponse');
const logger        = require('../utils/logger');
const payoutService = require('../services/payout.service');


const handleError = (res, error, logKey, meta = {}) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
  logger.error(logKey, { error: error.message, ...meta });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


const getSellerPayoutPreview = async (req, res) => {
  try {
    const orders  = await payoutService.getEligibleOrders(req.user.id);
    const preview = payoutService.buildPreview(orders);
    return apiResponse.success(res, preview);
  } catch (error) {
    return handleError(res, error, 'payout.preview.failed', { sellerId: req.user?.id });
  }
};


const requestSellerPayout = async (req, res) => {
  try {
    const { paymentMethod, phoneNumber, correspondent } = req.body;

    const result = await payoutService.requestPayout(req.user.id, {
      paymentMethod,
      phoneNumber,
      correspondent,
    });

    return apiResponse.created(res, {
      payoutId:      result.payout.id,
      reference:     result.payout.reference,
      status:        result.payout.status,
      amount:        result.payout.amount,
      currency:      result.payout.currency,
      ordersCount:   result.ordersCount,
      paymentMethod: result.payout.paymentMethod,
      phoneNumber:   result.payout.phoneNumber,
      correspondent: result.payout.correspondent,
    }, 'Demande de payout enregistrée et en cours de traitement');
  } catch (error) {
    return handleError(res, error, 'payout.request.failed', { sellerId: req.user?.id });
  }
};

module.exports = {
  getSellerPayoutPreview,
  requestSellerPayout,
};