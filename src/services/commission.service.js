'use strict';


const { Commission, Order, Payment, User, sequelize } = require('../models');
const walletService  = require('./wallet.service');
const createError    = require('../utils/createError');
const logger         = require('../utils/logger');
const { COMMISSION_TYPE } = require('../utils/constants');


/**
 * Crée une commission pour une commande payée et crédite le wallet vendeur.
 * Opération atomique : Commission.create + walletService wrappés dans une transaction.
 * Lock UPDATE sur Order et Commission pour éviter les race conditions (double webhook).
 */
const settleOrderCommission = async ({ orderId, paymentId = null }) => {
  const result = await sequelize.transaction(async (t) => {
    const order = await Order.findByPk(orderId, {
      lock:        t.LOCK.UPDATE,
      transaction: t,
    });

    if (!order) {
      throw createError('Commande introuvable', 404, 'ORDER_NOT_FOUND');
    }

    // Vérification doublon avec lock pour éviter la race condition
    const existing = await Commission.findOne({
      where:       { orderId },
      lock:        t.LOCK.UPDATE,
      transaction: t,
    });

    if (existing) {
      return { commission: existing, duplicate: true };
    }

    const grossAmount = Number(order.subtotal    || 0);
    const platformFee = Number(order.platformFee || 0);

    if (order.sellerAmount == null) {
      logger.error('commission.settle.missing_seller_amount', {
        orderId,
        grossAmount,
        platformFee,
      });
    }

    const netSellerAmount = Number(
      order.sellerAmount != null
        ? order.sellerAmount
        : Math.max(grossAmount - platformFee, 0)
    );

    const commission = await Commission.create(
      {
        orderId:         order.id,
        sellerId:        order.sellerId,
        paymentId,
        grossAmount:     Math.round(grossAmount),
        platformFee:     Math.round(platformFee),
        netSellerAmount: Math.round(netSellerAmount),
        currency:        'XAF',
        status:          'settled',
        settledAt:       new Date(),
        metadata:        { source: 'payment_success' },
      },
      { transaction: t }
    );

    const walletTx = await walletService.applyWalletTransaction(
      {
        sellerId:  order.sellerId,
        type:      'credit',
        category:  COMMISSION_TYPE.SALE,
        amount:    netSellerAmount,
        reference: `SALE-${order.id}`,
        orderId:   order.id,
        metadata: {
          commissionId: commission.id,
          paymentId:    paymentId || null,
        },
      },
      t
    );

    return {
      commission,
      walletTransaction: walletTx.transaction,
      duplicate:         false,
    };
  });

  return result;
};



const listSellerCommissions = async (sellerId, { page = 1, limit = 20, status } = {}) => {
  const safePage  = Number(page)  > 0 ? Number(page)              : 1;
  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 100) : 20;

  const where = { sellerId };
  if (status) where.status = status;

  const { count, rows } = await Commission.findAndCountAll({
    where,
    include: [{ model: Order, as: 'order' }],
    limit:   safeLimit,
    offset:  (safePage - 1) * safeLimit,
    order:   [['createdAt', 'DESC']],
  });

  return {
    commissions: rows,
    pagination: {
      totalItems: count,
      page:       safePage,
      limit:      safeLimit,
      totalPages: Math.ceil(count / safeLimit),
    },
  };
};



const listAllCommissions = async ({ page = 1, limit = 20, status, sellerId } = {}) => {
  const safePage  = Number(page)  > 0 ? Number(page)              : 1;
  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 100) : 20;

  const where = {};
  if (status)   where.status   = status;
  if (sellerId) where.sellerId = sellerId;

  const { count, rows } = await Commission.findAndCountAll({
    where,
    include: [
      { model: Order,   as: 'order' },
      { model: User,    as: 'seller',  attributes: ['id', 'name', 'email', 'role'] },
      { model: Payment, as: 'payment' },
    ],
    limit:  safeLimit,
    offset: (safePage - 1) * safeLimit,
    order:  [['createdAt', 'DESC']],
  });

  return {
    commissions: rows,
    pagination: {
      totalItems: count,
      page:       safePage,
      limit:      safeLimit,
      totalPages: Math.ceil(count / safeLimit),
    },
  };
};



const getSellerStats = async (sellerId) => {
  const rows = await Commission.findAll({
    where:      { sellerId },
    attributes: [
      'status',
      [Commission.sequelize.fn('COUNT', Commission.sequelize.col('id')),              'count'],
      [Commission.sequelize.fn('SUM',   Commission.sequelize.col('grossAmount')),     'grossAmount'],
      [Commission.sequelize.fn('SUM',   Commission.sequelize.col('platformFee')),     'platformFee'],
      [Commission.sequelize.fn('SUM',   Commission.sequelize.col('netSellerAmount')), 'netSellerAmount'],
    ],
    group: ['status'],
    raw:   true,
  });

  const stats = {
    total:    { count: 0, grossAmount: 0, platformFee: 0, netSellerAmount: 0 },
    byStatus: {},
  };

  rows.forEach((row) => {
    const item = {
      count:          Number(row.count          || 0),
      grossAmount:    Number(row.grossAmount    || 0),
      platformFee:    Number(row.platformFee    || 0),
      netSellerAmount:Number(row.netSellerAmount || 0),
    };

    stats.byStatus[row.status]    = item;
    stats.total.count             += item.count;
    stats.total.grossAmount       += item.grossAmount;
    stats.total.platformFee       += item.platformFee;
    stats.total.netSellerAmount   += item.netSellerAmount;
  });

  return stats;
};



const getCommissionDetails = async (commissionId, { sellerId } = {}) => {
  const where = { id: commissionId };
  if (sellerId) where.sellerId = sellerId;

  const commission = await Commission.findOne({
    where,
    include: [
      { model: Order,   as: 'order' },
      { model: User,    as: 'seller',  attributes: ['id', 'name', 'email', 'role'] },
      { model: Payment, as: 'payment' },
    ],
  });

  if (!commission) {
    throw createError('Commission introuvable', 404, 'COMMISSION_NOT_FOUND');
  }

  const grossAmount = Number(commission.grossAmount || 0);
  const platformFee = Number(commission.platformFee || 0);

  return {
    commission,
    calculation: {
      grossAmount,
      platformFee,
      netSellerAmount: Number(commission.netSellerAmount || 0),
      commissionRate:  grossAmount > 0
        ? Number(((platformFee / grossAmount) * 100).toFixed(2))
        : 0,
      currency: commission.currency,
    },
  };
};



module.exports = {
  settleOrderCommission,
  listSellerCommissions,
  listAllCommissions,
  getSellerStats,
  getCommissionDetails,
};