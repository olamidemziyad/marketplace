'use strict';


const apiResponse   = require('../utils/apiResponse');
const logger        = require('../utils/logger');
const refundService = require('../services/refund.service');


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


const createRefund = async (req, res) => {
  try {
    const { paymentId, reason, amount } = req.body;
    const result = await refundService.createRefund({ paymentId, reason, amount });

    // 202 Accepted — remboursement en cours de traitement (async PawaPay)
    if (result.isProcessing) {
      return apiResponse.success(
        res,
        {
          paymentId:      result.payment.id,
          refundId:       result.refund.id,
          reference:      result.refund.reference,
          providerStatus: result.providerStatus,
          status:         'processing',
        },
        'Remboursement initié et en cours de traitement',
        202
      );
    }

    return apiResponse.created(
      res,
      {
        paymentId:      result.payment.id,
        refundId:       result.refund.id,
        reference:      result.refund.reference,
        providerStatus: result.providerStatus,
        status:         result.isCompleted ? 'refunded' : result.internalStatus,
      },
      result.isCompleted ? 'Remboursement effectué' : 'Remboursement initié'
    );
  } catch (error) {
    return handleError(res, error, 'refund.create.failed', {
      paymentId: req.body?.paymentId,
      userId:    req.user?.id,
    });
  }
};

const listAllRefunds = async (req, res) => {
  try {
    const result = await refundService.listAllRefunds(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Remboursements récupérés');
  } catch (error) {
    return handleError(res, error, 'refund.list_all.failed');
  }
};

module.exports = { createRefund, listAllRefunds };