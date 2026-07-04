'use strict';

const { Op }                    = require('sequelize');
const { Delivery, Order, User, sequelize } = require('../models');
const createError               = require('../utils/createError');
const logger                    = require('../utils/logger');
const { getPagination, formatPage } = require('../utils/pagination');
const { ROLES }                     = require('../utils/constants');

const DELIVERY_STATUSES = new Set([
  'pending', 'assigned', 'in_transit',
  'delivered', 'failed', 'returned', 'cancelled',
]);

const computeIsDelayed = (estimatedDeliveryAt, status) => {
  if (!estimatedDeliveryAt) return false;
  if (['delivered', 'cancelled', 'failed', 'returned'].includes(String(status || ''))) return false;
  return new Date(estimatedDeliveryAt).getTime() < Date.now();
};

const getByOrderId = async (orderId, { actorId, role } = {}) => {
  try {
    const delivery = await Delivery.findOne({
      where:   { orderId },
      include: [
        { model: Order, as: 'order' },
        { model: User,  as: 'seller', attributes: ['id', 'name', 'email'] },
        { model: User,  as: 'buyer',  attributes: ['id', 'name', 'email'] },
      ],
    });

    if (!delivery) {
      throw createError('Livraison introuvable', 404, 'DELIVERY_NOT_FOUND');
    }

    if (actorId && role !== ROLES.ADMIN) {
      const isBuyer  = delivery.buyerId  === actorId;
      const isSeller = delivery.sellerId === actorId;
      if (!isBuyer && !isSeller) {
        throw createError('Accès non autorisé', 403, 'DELIVERY_FORBIDDEN');
      }
    }

    return delivery;
  } catch (error) {
    if (error.statusCode) throw error;
    logger.error('delivery.service.get_by_order_id.failed', { error: error.message, orderId });
    throw createError('Erreur interne lors de la récupération de la livraison', 500, 'DELIVERY_FETCH_INTERNAL_ERROR');
  }
};

const getById = async (deliveryId, { actorId, role } = {}) => {
  try {
    const delivery = await Delivery.findByPk(deliveryId, {
      include: [
        { model: Order, as: 'order' },
        { model: User,  as: 'seller', attributes: ['id', 'name', 'email'] },
        { model: User,  as: 'buyer',  attributes: ['id', 'name', 'email'] },
      ],
    });

    if (!delivery) {
      throw createError('Livraison introuvable', 404, 'DELIVERY_NOT_FOUND');
    }

    if (actorId && role !== ROLES.ADMIN) {
      const isBuyer  = delivery.buyerId  === actorId;
      const isSeller = delivery.sellerId === actorId;
      if (!isBuyer && !isSeller) {
        throw createError('Accès non autorisé', 403, 'DELIVERY_FORBIDDEN');
      }
    }

    return delivery;
  } catch (error) {
    if (error.statusCode) throw error;
    logger.error('delivery.service.get_by_id.failed', { error: error.message, deliveryId });
    throw createError('Erreur interne lors de la récupération de la livraison', 500, 'DELIVERY_FETCH_INTERNAL_ERROR');
  }
};

const listByActor = async ({ actorId, role, page, limit, status } = {}) => {
  try {
    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit });
    const where = {};

    // Correction de la logique Admin : si c'est un admin, il voit TOUT. 
    // Si c'est un Seller ou Buyer (y compris un admin agissant en tant que tel), on filtre par son ID.
    if (role === ROLES.SELLER) where.sellerId = actorId;
    else if (role === ROLES.BUYER)  where.buyerId  = actorId;

    if (status && DELIVERY_STATUSES.has(status)) where.status = status;

    const result = await Delivery.findAndCountAll({
      where,
      include: [{ model: Order, as: 'order' }],
      limit:   safeLimit,
      offset,
      order:   [['createdAt', 'DESC']],
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return { deliveries: items, pagination };
  } catch (error) {
    logger.error('delivery.service.list_by_actor.failed', { error: error.message, actorId, role });
    throw createError('Erreur interne lors de la récupération des livraisons', 500, 'DELIVERY_LIST_INTERNAL_ERROR');
  }
};

const listAll = async ({ page, limit, status, sellerId, buyerId } = {}) => {
  try {
    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit });
    const where = {};

    if (status && DELIVERY_STATUSES.has(status)) where.status = status;
    if (sellerId)                                   where.sellerId = sellerId;
    if (buyerId)                                    where.buyerId  = buyerId;

    const result = await Delivery.findAndCountAll({
      where,
      include: [
        { model: Order, as: 'order' },
        { model: User,  as: 'seller', attributes: ['id', 'name', 'email'] },
        { model: User,  as: 'buyer',  attributes: ['id', 'name', 'email'] },
      ],
      limit:  safeLimit,
      offset,
      order:  [['createdAt', 'DESC']],
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return { deliveries: items, pagination };
  } catch (error) {
    logger.error('delivery.service.list_all.failed', { error: error.message });
    throw createError('Erreur interne lors de la récupération des livraisons', 500, 'DELIVERY_LIST_INTERNAL_ERROR');
  }
};

const upsertForSellerOrder = async ({ sellerId, orderId, payload }) => {
  const transaction = await sequelize.transaction();

  try {
    const order = await Order.findOne({
      where:       { id: orderId, sellerId },
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!order) {
      await transaction.rollback();
      throw createError(
        "Commande non trouvée ou vous n'êtes pas autorisé",
        404,
        'DELIVERY_ORDER_NOT_FOUND'
      );
    }

    const existing = await Delivery.findOne({
      where:       { orderId },
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    const status = payload.status || existing?.status || 'pending';

    if (!DELIVERY_STATUSES.has(status)) {
      await transaction.rollback();
      throw createError('Statut de livraison invalide', 400, 'DELIVERY_INVALID_STATUS');
    }

    // Sécurité flux : Interdire de forcer le statut "delivered" via l'upsert vendeur si réservé à l'acheteur
    if (status === 'delivered' && (!existing || existing.status !== 'delivered')) {
      await transaction.rollback();
      throw createError('Veuillez utiliser la confirmation de réception pour passer au statut livré', 400, 'DELIVERY_CANNOT_FORCE_DELIVERED');
    }

    const estimatedDeliveryAt =
      payload.estimatedDeliveryAt ?? existing?.estimatedDeliveryAt ?? null;

    const deliveryData = {
      orderId,
      sellerId:        order.sellerId,
      buyerId:         order.buyerId,
      carrier:         payload.carrier         !== undefined ? payload.carrier         : existing?.carrier         ?? null,
      trackingNumber:  payload.trackingNumber  !== undefined ? payload.trackingNumber  : existing?.trackingNumber  ?? null,
      status,
      estimatedDeliveryAt,
      slaHours:        payload.slaHours        !== undefined ? payload.slaHours        : existing?.slaHours        ?? null,
      deliveredAt:     existing?.deliveredAt ?? null,
      currentLocation: payload.currentLocation !== undefined ? payload.currentLocation : existing?.currentLocation ?? null,
      notes:           payload.notes           !== undefined ? payload.notes           : existing?.notes           ?? null,
      metadata:        payload.metadata        !== undefined ? payload.metadata        : existing?.metadata        ?? null,
    };
    deliveryData.isDelayed = computeIsDelayed(deliveryData.estimatedDeliveryAt, status);

    let delivery;
    let created;

    if (!existing) {
      delivery = await Delivery.create(deliveryData, { transaction });
      created  = true;
    } else {
      await existing.update(deliveryData, { transaction });
      delivery = existing;
      created  = false;
    }

    await transaction.commit();

    logger.info('delivery.service.upserted', {
      deliveryId: delivery.id,
      orderId,
      sellerId,
      created,
    });

    return { delivery, created };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('delivery.service.upsert.failed', { error: error.message, orderId, sellerId });
    throw createError(
      'Erreur interne lors de la sauvegarde de la livraison',
      500,
      'DELIVERY_UPSERT_INTERNAL_ERROR'
    );
  }
};

const updateStatus = async ({ deliveryId, actorId, role, status, currentLocation, notes }) => {
  if (!DELIVERY_STATUSES.has(status)) {
    throw createError('Statut de livraison invalide', 400, 'DELIVERY_INVALID_STATUS');
  }

  // Sécurité flux : Interdire de passer au statut "delivered" manuellement d'ici
  if (status === 'delivered') {
    throw createError('La confirmation du statut livré doit être initiée par la confirmation de réception', 400, 'DELIVERY_STATUS_FLOW_RESTRICTED');
  }

  const transaction = await sequelize.transaction();

  try {
    const delivery = await Delivery.findByPk(deliveryId, {
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!delivery) {
      await transaction.rollback();
      throw createError('Livraison introuvable', 404, 'DELIVERY_NOT_FOUND');
    }

    // Guard de Sécurité STRICT : Seul l'admin ou le vendeur assigné peut modifier le statut d'acheminement
    const isAdmin = role === ROLES.ADMIN;
    const isAssignedSeller = role === ROLES.SELLER && delivery.sellerId === actorId;

    if (!isAdmin && !isAssignedSeller) {
      await transaction.rollback();
      throw createError("Accès non autorisé à la modification du statut", 403, 'DELIVERY_FORBIDDEN');
    }

    await delivery.update(
      {
        status,
        currentLocation: currentLocation !== undefined ? currentLocation : delivery.currentLocation,
        notes:           notes           !== undefined ? notes           : delivery.notes,
        isDelayed:       computeIsDelayed(delivery.estimatedDeliveryAt, status),
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('delivery.service.status_updated', {
      deliveryId,
      status,
      actorId,
    });

    return { delivery };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('delivery.service.update_status.failed', { error: error.message, deliveryId });
    throw createError(
      'Erreur interne lors de la mise à jour du statut',
      500,
      'DELIVERY_UPDATE_STATUS_INTERNAL_ERROR'
    );
  }
};

const confirmReceived = async ({ deliveryId, buyerId }) => {
  const transaction = await sequelize.transaction();

  try {
    const delivery = await Delivery.findByPk(deliveryId, {
      include:     [{ model: Order, as: 'order' }],
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!delivery) {
      await transaction.rollback();
      throw createError('Livraison introuvable', 404, 'DELIVERY_NOT_FOUND');
    }

    if (delivery.buyerId !== buyerId) {
      await transaction.rollback();
      throw createError('Accès non autorisé', 403, 'DELIVERY_FORBIDDEN');
    }

    if (['cancelled', 'failed', 'returned'].includes(delivery.status)) {
      await transaction.rollback();
      throw createError(
        'Cette livraison ne peut pas être confirmée',
        400,
        'DELIVERY_CANNOT_CONFIRM'
      );
    }

    const confirmedAt = new Date();

    await delivery.update(
      {
        status:      'delivered',
        deliveredAt: delivery.deliveredAt || confirmedAt,
        isDelayed:   false,
        metadata: {
          ...(delivery.metadata || {}),
          buyerConfirmedAt: confirmedAt,
          fundsRelease: {
            status: 'ready',
            reason: 'buyer_confirmed_delivery',
          },
        },
      },
      { transaction }
    );

    if (delivery.order && delivery.order.status !== 'delivered') {
      await delivery.order.update(
        {
          status:      'delivered',
          deliveredAt: delivery.order.deliveredAt || confirmedAt,
        },
        { transaction }
      );
    }

    await transaction.commit();

    const fresh = await Delivery.findByPk(deliveryId, {
      include: [
        { model: Order, as: 'order' },
        { model: User,  as: 'seller', attributes: ['id', 'name', 'email'] },
        { model: User,  as: 'buyer',  attributes: ['id', 'name', 'email'] },
      ],
    });

    logger.info('delivery.service.confirmed_received', {
      deliveryId,
      buyerId,
      fundsRelease: 'ready',
      orderId: delivery.orderId,
    });

    return { delivery: fresh };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('delivery.service.confirm_received.failed', { error: error.message, deliveryId, buyerId });
    throw createError(
      'Erreur interne lors de la confirmation de réception',
      500,
      'DELIVERY_CONFIRM_INTERNAL_ERROR'
    );
  }
};

const reportIssue = async ({ deliveryId, reporterId, role, issueType, description }) => {
  const allowedIssueTypes = new Set(['missing', 'damaged', 'wrong_item', 'late']);

  if (!allowedIssueTypes.has(issueType)) {
    throw createError('Type de problème invalide', 400, 'DELIVERY_INVALID_ISSUE_TYPE');
  }

  const transaction = await sequelize.transaction();

  try {
    const delivery = await Delivery.findByPk(deliveryId, {
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!delivery) {
      await transaction.rollback();
      throw createError('Livraison introuvable', 404, 'DELIVERY_NOT_FOUND');
    }

    const isAdmin  = role === ROLES.ADMIN;
    const isBuyer  = delivery.buyerId  === reporterId;
    const isSeller = delivery.sellerId === reporterId;

    if (!isAdmin && !isBuyer && !isSeller) {
      await transaction.rollback();
      throw createError('Accès non autorisé', 403, 'DELIVERY_FORBIDDEN');
    }

    const issues = Array.isArray(delivery.metadata?.issues) ? delivery.metadata.issues : [];

    await delivery.update(
      {
        metadata: {
          ...(delivery.metadata || {}),
          issueStatus: 'open',
          issues: [
            ...issues,
            {
              issueType,
              description,
              reporterId,
              reporterRole: role,
              reportedAt:   new Date(),
            },
          ],
        },
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('delivery.service.issue_reported', {
      deliveryId,
      issueType,
      reporterId,
    });

    return { delivery };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('delivery.service.report_issue.failed', { error: error.message, deliveryId, reporterId });
    throw createError(
      'Erreur interne lors du signalement',
      500,
      'DELIVERY_REPORT_ISSUE_INTERNAL_ERROR'
    );
  }
};

module.exports = {
  DELIVERY_STATUSES,
  getByOrderId,
  getById,
  listByActor,
  listAll,
  upsertForSellerOrder,
  updateStatus,
  confirmReceived,
  reportIssue,
};