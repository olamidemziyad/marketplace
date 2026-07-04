'use strict';


const apiResponse       = require('../utils/apiResponse');
const logger            = require('../utils/logger');
const commissionService = require('../services/commission.service');
const { ROLES }         = require('../utils/constants');


const handleError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


const getMyCommissions = async (req, res) => {
  try {
    const result = await commissionService.listSellerCommissions(
      req.user.id,
      req.validatedQuery || {}
    );
    const { commissions, pagination } = result;
    return apiResponse.paginated(res, commissions, pagination, 'Commissions récupérées');
  } catch (error) {
    return handleError(res, error, 'commission.get_my.failed');
  }
};


const getCommissionStats = async (req, res) => {
  try {
    const stats = await commissionService.getSellerStats(req.user.id);
    return apiResponse.success(res, stats);
  } catch (error) {
    return handleError(res, error, 'commission.get_stats.failed');
  }
};


const getCommissionDetails = async (req, res) => {
  try {
    const { commissionId } = req.validatedParams || {};

    const result = await commissionService.getCommissionDetails(commissionId, {
      sellerId: req.user.role === ROLES.ADMIN ? null : req.user.id,
    });
    return apiResponse.success(res, result);
  } catch (error) {
    return handleError(res, error, 'commission.get_details.failed');
  }
};


const getAllCommissions = async (req, res) => {
  try {
    const result = await commissionService.listAllCommissions(req.validatedQuery || {});
    const { commissions, pagination } = result;
    return apiResponse.paginated(res, commissions, pagination, 'Commissions récupérées');
  } catch (error) {
    return handleError(res, error, 'commission.get_all.failed');
  }
};


module.exports = {
  getMyCommissions,
  getCommissionStats,
  getCommissionDetails,
  getAllCommissions,
};