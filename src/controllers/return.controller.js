'use strict';


const apiResponse   = require('../utils/apiResponse');
const logger        = require('../utils/logger');
const returnService = require('../services/return.service');
const { ROLES }     = require('../utils/constants');


const createReturnRequest = async (req, res) => {
  try {
    const result = await returnService.createReturnRequest({
      buyerId:     req.user.id,
      orderId:     req.body.orderId,
      orderItemId: req.body.orderItemId,
      reason:      req.body.reason,
      metadata:    req.body.metadata,
    });
    return apiResponse.created(res, result.returnRequest, 'Demande de retour créée');
  } catch (error) {
    logger.error('return.create.failed', {
      error:   error.message,
      userId:  req.user?.id,
      orderId: req.body?.orderId,
    });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la création du retour',
      error.statusCode || 500
    );
  }
};


const getMyReturns = async (req, res) => {
  try {
    const data = await returnService.listByActor({
      actorId: req.user.id,
      role:    ROLES.BUYER,
      page:    req.query.page,
      limit:   req.query.limit,
      status:  req.query.status,
    });
    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('return.get_my.failed', { error: error.message, userId: req.user?.id });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la récupération des retours',
      error.statusCode || 500
    );
  }
};


const getSellerReturns = async (req, res) => {
  try {
    const data = await returnService.listByActor({
      actorId: req.user.id,
      role:    ROLES.SELLER,
      page:    req.query.page,
      limit:   req.query.limit,
      status:  req.query.status,
    });
    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('return.get_seller.failed', { error: error.message, userId: req.user?.id });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la récupération des retours vendeur',
      error.statusCode || 500
    );
  }
};


const getAdminReturns = async (req, res) => {
  try {
    const data = await returnService.listByActor({
      actorId: req.user.id,
      role:    ROLES.ADMIN,
      page:    req.query.page,
      limit:   req.query.limit,
      status:  req.query.status,
    });
    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('return.get_admin.failed', { error: error.message, userId: req.user?.id });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la récupération des retours',
      error.statusCode || 500
    );
  }
};


const getReturnById = async (req, res) => {
  try {
    const item = await returnService.getByIdForActor({
      returnId: req.params.returnId,
      actorId:  req.user.id,
      role:     req.user.role,
    });
    if (!item) return apiResponse.error(res, 'Retour introuvable', 404);
    return apiResponse.success(res, item);
  } catch (error) {
    logger.error('return.get_by_id.failed', {
      error:    error.message,
      userId:   req.user?.id,
      returnId: req.params?.returnId,
    });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la récupération du retour',
      error.statusCode || 500
    );
  }
};


const reviewReturn = async (req, res) => {
  try {
    const result = await returnService.reviewReturn({
      returnId:        req.params.returnId,
      actorId:         req.user.id,
      role:            req.user.role,
      action:          req.body.action,
      rejectionReason: req.body.rejectionReason,
    });
    return apiResponse.success(res, result.returnRequest, 'Retour révisé avec succès');
  } catch (error) {
    logger.error('return.review.failed', {
      error:    error.message,
      userId:   req.user?.id,
      returnId: req.params?.returnId,
    });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la revue du retour',
      error.statusCode || 500
    );
  }
};


const resolveReturn = async (req, res) => {
  try {
    const result = await returnService.resolveReturn({
      returnId:   req.params.returnId,
      actorId:    req.user.id,
      role:       req.user.role,
      resolution: req.body.resolution,
      status:     req.body.status,
    });
    return apiResponse.success(res, result.returnRequest, 'Retour résolu avec succès');
  } catch (error) {
    logger.error('return.resolve.failed', {
      error:    error.message,
      userId:   req.user?.id,
      returnId: req.params?.returnId,
    });
    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur lors de la résolution du retour',
      error.statusCode || 500
    );
  }
};

module.exports = {
  createReturnRequest,
  getMyReturns,
  getSellerReturns,
  getAdminReturns,
  getReturnById,
  reviewReturn,
  resolveReturn,
};