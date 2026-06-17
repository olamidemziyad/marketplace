'use strict';


const { Op } = require('sequelize');
const { Return, Order, OrderItem, Product, User, sequelize } = require('../models');
const createError    = require('../utils/createError');
const logger         = require('../utils/logger');
const { ROLES }      = require('../utils/constants');

const RETURN_WINDOW_DAYS  = Number(process.env.RETURN_WINDOW_DAYS || 7);
const REVIEWABLE_STATUSES = new Set(['requested']);
const RESOLVABLE_STATUSES = new Set(['approved']);
const VALID_STATUSES      = ['requested', 'approved', 'rejected', 'completed', 'cancelled'];


const buildPagination = (page, limit, total) => ({
  totalItems: total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});


const listByActor = async ({ actorId, role, page = 1, limit = 20, status }) => {
  const safePage  = Number(page)  > 0 ? Number(page)               : 1;
  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 100) : 20;
  const where     = {};

  if (role === ROLES.BUYER)  where.buyerId  = actorId;
  if (role === ROLES.SELLER) where.sellerId = actorId;

  if (status && VALID_STATUSES.includes(status)) {
    where.status = status;
  }

  const { count, rows } = await Return.findAndCountAll({
    where,
    include: [
      { model: Order, as: 'order' },
      {
        model:   OrderItem,
        as:      'orderItem',
        include: [{ model: Product, as: 'product' }],
      },
    ],
    limit:  safeLimit,
    offset: (safePage - 1) * safeLimit,
    order:  [['createdAt', 'DESC']],
  });

  return {
    returns:    rows,
    pagination: buildPagination(safePage, safeLimit, count),
  };
};


// Pour role === ROLES.ADMIN : aucun filtre actorId appliqué (accès total, intentionnel)
const getByIdForActor = async ({ returnId, actorId, role }) => {
  const where = { id: returnId };
  if (role === ROLES.BUYER)  where.buyerId  = actorId;
  if (role === ROLES.SELLER) where.sellerId = actorId;

  return Return.findOne({
    where,
    include: [
      { model: Order, as: 'order' },
      {
        model:   OrderItem,
        as:      'orderItem',
        include: [{ model: Product, as: 'product' }],
      },
      { model: User, as: 'buyer',  attributes: ['id', 'name', 'email'] },
      { model: User, as: 'seller', attributes: ['id', 'name', 'email'] },
    ],
  });
};


const createReturnRequest = async ({ buyerId, orderId, orderItemId, reason, metadata }) => {
  const transaction = await sequelize.transaction();

  try {
    const order = await Order.findOne({
      where:       { id: orderId, buyerId },
      include:     [{ model: OrderItem, as: 'items' }],
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!order) {
      await transaction.rollback();
      throw createError('Commande introuvable', 404, 'RETURN_ORDER_NOT_FOUND');
    }

    if (!['delivered', 'paid', 'processing', 'shipped'].includes(order.status)) {
      await transaction.rollback();
      throw createError(
        `Retour indisponible pour une commande ${order.status}`,
        400,
        'RETURN_INVALID_ORDER_STATUS'
      );
    }

    if (order.deliveredAt) {
      const windowMs = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
      if (Date.now() - new Date(order.deliveredAt).getTime() > windowMs) {
        await transaction.rollback();
        throw createError(
          'La fenêtre de retour est dépassée',
          400,
          'RETURN_WINDOW_EXPIRED'
        );
      }
    }

    let selectedOrderItemId = null;
    if (orderItemId) {
      const item = order.items.find((it) => it.id === orderItemId);
      if (!item) {
        await transaction.rollback();
        throw createError(
          "orderItemId n'appartient pas à cette commande",
          400,
          'RETURN_INVALID_ORDER_ITEM'
        );
      }
      selectedOrderItemId = item.id;
    }

    const duplicate = await Return.findOne({
      where: {
        orderId,
        ...(selectedOrderItemId ? { orderItemId: selectedOrderItemId } : {}),
        status: { [Op.in]: ['requested', 'approved'] },
      },
      transaction,
    });

    if (duplicate) {
      await transaction.rollback();
      throw createError(
        'Un retour est déjà en cours pour cette commande/article',
        409,
        'RETURN_DUPLICATE'
      );
    }

    const created = await Return.create(
      {
        orderId,
        orderItemId: selectedOrderItemId,
        buyerId,
        sellerId:    order.sellerId,
        reason:      String(reason).trim(),
        metadata:    metadata || null,
        status:      'requested',
        requestedAt: new Date(),
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('return.service.created', {
      returnId: created.id,
      buyerId,
      orderId,
    });

    return { returnRequest: created };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('return.service.create.failed', { error: error.message, buyerId, orderId });
    throw createError(
      'Erreur interne lors de la création du retour',
      500,
      'RETURN_INTERNAL_ERROR'
    );
  }
};


const reviewReturn = async ({ returnId, actorId, role, action, rejectionReason }) => {
  const transaction = await sequelize.transaction();

  try {
    const where = { id: returnId };
    if (role === ROLES.SELLER) where.sellerId = actorId;

    const ret = await Return.findOne({
      where,
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!ret) {
      await transaction.rollback();
      throw createError('Retour introuvable', 404, 'RETURN_NOT_FOUND');
    }

    if (!REVIEWABLE_STATUSES.has(ret.status)) {
      await transaction.rollback();
      throw createError(
        `Retour non reviewable au statut ${ret.status}`,
        400,
        'RETURN_NOT_REVIEWABLE'
      );
    }

    await ret.update(
      {
        status:          action === 'approve' ? 'approved' : 'rejected',
        reviewedAt:      new Date(),
        rejectionReason: action === 'reject' ? String(rejectionReason).trim() : null,
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('return.service.reviewed', {
      returnId: ret.id,
      action,
      actorId,
    });

    return { returnRequest: ret };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('return.service.review.failed', { error: error.message, returnId, actorId });
    throw createError(
      'Erreur interne lors de la revue du retour',
      500,
      'RETURN_REVIEW_INTERNAL_ERROR'
    );
  }
};


const resolveReturn = async ({ returnId, actorId, role, resolution, status }) => {
  const resolvedStatus = status || 'completed';
  const transaction    = await sequelize.transaction();

  try {
    const where = { id: returnId };
    if (role === ROLES.SELLER) where.sellerId = actorId;

    const ret = await Return.findOne({
      where,
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });

    if (!ret) {
      await transaction.rollback();
      throw createError('Retour introuvable', 404, 'RETURN_NOT_FOUND');
    }

    if (resolvedStatus === 'completed' && !RESOLVABLE_STATUSES.has(ret.status)) {
      await transaction.rollback();
      throw createError(
        `Retour non résolvable au statut ${ret.status}`,
        400,
        'RETURN_NOT_RESOLVABLE'
      );
    }

    if (resolvedStatus === 'cancelled' && !['requested', 'approved'].includes(ret.status)) {
      await transaction.rollback();
      throw createError(
        `Annulation impossible au statut ${ret.status}`,
        400,
        'RETURN_CANCEL_INVALID_STATUS'
      );
    }

    await ret.update(
      {
        status:     resolvedStatus,
        resolution: String(resolution).trim(),
        resolvedAt: new Date(),
      },
      { transaction }
    );

    await transaction.commit();

    logger.info('return.service.resolved', {
      returnId: ret.id,
      resolvedStatus,
      actorId,
    });

    return { returnRequest: ret };
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('return.service.resolve.failed', { error: error.message, returnId, actorId });
    throw createError(
      'Erreur interne lors de la résolution du retour',
      500,
      'RETURN_RESOLVE_INTERNAL_ERROR'
    );
  }
};

module.exports = {
  listByActor,
  getByIdForActor,
  createReturnRequest,
  reviewReturn,
  resolveReturn,
};