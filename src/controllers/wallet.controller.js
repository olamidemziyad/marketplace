'use strict';


const apiResponse   = require('../utils/apiResponse');
const logger        = require('../utils/logger');
const walletService = require('../services/wallet.service');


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


const getMyWallet = async (req, res) => {
  try {
    const data = await walletService.getWalletSummary(req.user.id);
    return apiResponse.success(res, data);
  } catch (error) {
    return handleError(res, error, 'wallet.getMyWallet.failed', { userId: req.user.id });
  }
};


const getMyTransactions = async (req, res) => {
  try {
    // validateWithJoi + convert:true a déjà casté page/limit en number
    const { page, limit } = req.validatedQuery || {};

    const result = await walletService.getTransactionHistory(req.user.id, { page, limit });
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Transactions récupérées');
  } catch (error) {
    return handleError(res, error, 'wallet.getMyTransactions.failed', { userId: req.user.id });
  }
};

module.exports = {
  getMyWallet,
  getMyTransactions,
};