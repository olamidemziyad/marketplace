'use strict';


const apiResponse  = require('../utils/apiResponse');
const logger       = require('../utils/logger');
const adminService = require('../services/admin.service');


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


const getKpis = async (_req, res) => {
  try {
    const data = await adminService.getKpis();
    return apiResponse.success(res, data);
  } catch (error) {
    return handleError(res, error, 'admin.get_kpis.failed');
  }
};


const listPendingSellers = async (_req, res) => {
  try {
    const data = await adminService.listPendingSellers();
    return apiResponse.success(res, data);
  } catch (error) {
    return handleError(res, error, 'admin.list_pending_sellers.failed');
  }
};


const reviewSeller = async (req, res) => {
  try {
    const { sellerProfileId }    = req.validatedParams || {};
    const { sellerProfile, message } = await adminService.reviewSeller({
      sellerProfileId,
      action: req.body.action,
    });
    return apiResponse.success(res, sellerProfile, message);
  } catch (error) {
    return handleError(res, error, 'admin.review_seller.failed');
  }
};


const getAllOrders = async (req, res) => {
  try {
    const result = await adminService.getAllOrders(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Commandes récupérées');
  } catch (error) {
    return handleError(res, error, 'admin.get_all_orders.failed');
  }
};


const getAllPayments = async (req, res) => {
  try {
    const result = await adminService.getAllPayments(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Paiements récupérés');
  } catch (error) {
    return handleError(res, error, 'admin.get_all_payments.failed');
  }
};


const getAllPayouts = async (req, res) => {
  try {
    const result = await adminService.getAllPayouts(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Payouts récupérés');
  } catch (error) {
    return handleError(res, error, 'admin.get_all_payouts.failed');
  }
};


const getAllUsers = async (req, res) => {
  try {
    const result = await adminService.getAllUsers(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Utilisateurs récupérés');
  } catch (error) {
    return handleError(res, error, 'admin.get_all_users.failed');
  }
};


module.exports = {
  getKpis,
  listPendingSellers,
  reviewSeller,
  getAllOrders,
  getAllPayments,
  getAllPayouts,
  getAllUsers,
};