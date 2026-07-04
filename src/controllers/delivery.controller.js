'use strict';

const apiResponse     = require('../utils/apiResponse');
const logger          = require('../utils/logger');
const deliveryService = require('../services/delivery.service');
const { ROLES }       = require('../utils/constants');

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

const listMyDeliveries = async (req, res) => {
  try {
    const { page, limit, status } = req.validatedQuery || {};
    
    // Détermination dynamique du rôle pour éviter que l'admin ne déclenche un listAll involontaire
    // Si l'admin demande ses livraisons perso, on traite la requête selon un rôle précis de filtrage
    const filterRole = req.user.role === ROLES.ADMIN ? (req.query.asRole || null) : req.user.role;

    const { deliveries, pagination } = await deliveryService.listByActor({
      actorId: req.user.id,
      role:    filterRole,
      page, limit, status,
    });
    return apiResponse.paginated(res, deliveries, pagination);
  } catch (error) {
    return handleError(res, error, 'delivery.list_my.failed', { userId: req.user?.id });
  }
};

const listAllDeliveries = async (req, res) => {
  try {
    const { page, limit, status, sellerId, buyerId } = req.validatedQuery || {};
    const { deliveries, pagination } = await deliveryService.listAll({ page, limit, status, sellerId, buyerId });
    return apiResponse.paginated(res, deliveries, pagination);
  } catch (error) {
    return handleError(res, error, 'delivery.list_all.failed', { userId: req.user?.id });
  }
};

const getDeliveryById = async (req, res) => {
  try {
    const { deliveryId } = req.validatedParams || {};
    const delivery = await deliveryService.getById(deliveryId, {
      actorId: req.user.id,
      role:    req.user.role,
    });
    return apiResponse.success(res, delivery);
  } catch (error) {
    return handleError(res, error, 'delivery.get_by_id.failed', { userId: req.user?.id });
  }
};

const getDeliveryByOrder = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const delivery = await deliveryService.getByOrderId(orderId, {
      actorId: req.user.id,
      role:    req.user.role,
    });
    return apiResponse.success(res, delivery);
  } catch (error) {
    return handleError(res, error, 'delivery.get_by_order.failed', { userId: req.user?.id });
  }
};

const upsertDeliveryForOrder = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const result = await deliveryService.upsertForSellerOrder({
      sellerId: req.user.id,
      orderId,
      payload:  req.body,
    });
    if (result.created) {
      return apiResponse.created(res, result.delivery, 'Livraison créée avec succès');
    }
    return apiResponse.success(res, result.delivery, 'Livraison mise à jour avec succès');
  } catch (error) {
    return handleError(res, error, 'delivery.upsert.failed', { userId: req.user?.id });
  }
};

const updateDeliveryStatus = async (req, res) => {
  try {
    const { deliveryId } = req.validatedParams || {};
    const result = await deliveryService.updateStatus({
      deliveryId,
      actorId:         req.user.id,
      role:            req.user.role,
      status:          req.body.status,
      currentLocation: req.body.currentLocation,
      notes:           req.body.notes,
    });
    return apiResponse.success(res, result.delivery, 'Statut livraison mis à jour');
  } catch (error) {
    return handleError(res, error, 'delivery.update_status.failed', { userId: req.user?.id });
  }
};

const confirmDeliveryReceived = async (req, res) => {
  try {
    const { deliveryId } = req.validatedParams || {};
    const result = await deliveryService.confirmReceived({
      deliveryId,
      buyerId: req.user.id,
    });
    return apiResponse.success(res, result.delivery, 'Réception confirmée');
  } catch (error) {
    return handleError(res, error, 'delivery.confirm_received.failed', { userId: req.user?.id });
  }
};

const reportDeliveryIssue = async (req, res) => {
  try {
    const { deliveryId } = req.validatedParams || {};
    const result = await deliveryService.reportIssue({
      deliveryId,
      reporterId:  req.user.id,
      role:        req.user.role,
      issueType:   req.body.issueType,
      description: req.body.description,
    });
    return apiResponse.success(res, result.delivery, 'Problème signalé');
  } catch (error) {
    return handleError(res, error, 'delivery.report_issue.failed', { userId: req.user?.id });
  }
};

module.exports = {
  listMyDeliveries,
  listAllDeliveries,
  getDeliveryById,
  getDeliveryByOrder,
  upsertDeliveryForOrder,
  updateDeliveryStatus,
  confirmDeliveryReceived,
  reportDeliveryIssue,
};