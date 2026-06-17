'use strict';


const { v4: uuidv4 } = require('uuid');
const { Op }         = require('sequelize');
const { Order, SellerProfile, Payout, PayoutOrder, sequelize } = require('../models');
const createError    = require('../utils/createError');
const logger         = require('../utils/logger');
const { PAYOUT_STATUS } = require('../utils/constants');
const {
  initiatePayout,
  getPayoutStatus,
} = require('./pawapay.service');


const getLockedOrderIds = async (sellerId, transaction = null) => {
  const activePayoutOrders = await PayoutOrder.findAll({
    include: [{
      model:    Payout,
      as:       'payout',
      where:    {
        sellerId,
        status: { [Op.in]: [PAYOUT_STATUS.REQUESTED, PAYOUT_STATUS.PROCESSING, PAYOUT_STATUS.PAID] },
      },
      required: true,
    }],
    attributes: ['orderId'],
    ...(transaction && { transaction }),
  });
  return activePayoutOrders.map((po) => po.orderId);
};


const getEligibleOrders = async (sellerId) => {
  const lockedOrderIds = await getLockedOrderIds(sellerId);
  const where = { sellerId, status: 'completed' };
  if (lockedOrderIds.length > 0) where.id = { [Op.notIn]: lockedOrderIds };
  return Order.findAll({ where });
};


const buildPreview = (orders) => {
  const totalAmount = orders.reduce((sum, o) => sum + (o.sellerAmount || 0), 0);
  return {
    ordersCount: orders.length,
    totalAmount,
    currency:    'XAF',
    orders:      orders.map((o) => ({
      id:           o.id,
      orderNumber:  o.orderNumber,
      sellerAmount: o.sellerAmount,
      completedAt:  o.updatedAt,
    })),
  };
};


const requestPayout = async (sellerId, { paymentMethod, phoneNumber, correspondent }) => {
  const transaction = await sequelize.transaction();
  let payout;
  let orders;

  try {
    const lockedOrderIds = await getLockedOrderIds(sellerId, transaction);
    const where = { sellerId, status: 'completed' };
    if (lockedOrderIds.length > 0) where.id = { [Op.notIn]: lockedOrderIds };

    orders = await Order.findAll({ where, lock: transaction.LOCK.UPDATE, transaction });

    if (orders.length === 0) {
      await transaction.rollback();
      throw createError('Aucune commande éligible au payout', 400, 'PAYOUT_NO_ELIGIBLE_ORDERS');
    }

    const totalAmount = orders.reduce((sum, o) => sum + (o.sellerAmount || 0), 0);
    if (totalAmount <= 0) {
      await transaction.rollback();
      throw createError('Montant total invalide pour le payout', 400, 'PAYOUT_INVALID_AMOUNT');
    }

    payout = await Payout.create(
      {
        sellerId,
        reference:     `PAY-${uuidv4()}`,
        amount:        totalAmount,
        currency:      'XAF',
        paymentMethod,
        phoneNumber,
        correspondent,
        status:        PAYOUT_STATUS.REQUESTED,
        requestedAt:   new Date(),
      },
      { transaction }
    );

    await PayoutOrder.bulkCreate(
      orders.map((o) => ({ payoutId: payout.id, orderId: o.id, amount: o.sellerAmount })),
      { transaction }
    );

    await transaction.commit();
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.statusCode) throw error;
    logger.error('payout.service.request.db_failed', { error: error.message, sellerId });
    throw createError('Erreur interne lors de la création du payout', 500, 'PAYOUT_INTERNAL_ERROR');
  }

  try {
    const result = await initiatePayout({
      phoneNumber,
      amount:      payout.amount,
      payoutId:    payout.reference,
      sellerId,
      correspondent,
    });

    if (result.success) {
      await payout.update({
        status:           PAYOUT_STATUS.PROCESSING,
        providerPayoutId: result.payoutId || payout.reference,
      });

      logger.info('payout.service.requested', {
        payoutId:    payout.id,
        sellerId,
        amount:      payout.amount,
        ordersCount: orders.length,
      });

      return { payout, ordersCount: orders.length };
    }

    await payout.update({ status: PAYOUT_STATUS.FAILED, failureReason: result.error });
    throw createError(result.error || 'Erreur PawaPay lors du payout', 502, 'PAYOUT_PROVIDER_ERROR');

  } catch (error) {
    if (error.statusCode) throw error;
    await payout.update({ status: PAYOUT_STATUS.FAILED, failureReason: 'Erreur réseau PawaPay' }).catch(() => {});
    logger.error('payout.service.pawapay_network_error', { error: error.message, sellerId });
    throw createError('Erreur réseau lors de la communication avec PawaPay', 502, 'PAYOUT_NETWORK_ERROR');
  }
};


const releaseFunds = async (order) => {
  try {
    if (order.status !== 'completed') {
      return { success: false, error: 'La commande doit être completed' };
    }
    if (!order.sellerAmount || order.sellerAmount <= 0) {
      return { success: false, error: 'Montant vendeur invalide' };
    }

    const sellerProfile = await SellerProfile.findOne({ where: { userId: order.sellerId } });
    if (!sellerProfile)               return { success: false, error: 'Profil vendeur introuvable' };
    if (!sellerProfile.phoneNumber) {
      logger.error('payout.service.no_phone', { sellerId: order.sellerId });
      return { success: false, error: 'Numéro de téléphone vendeur manquant' };
    }

    const correspondent = sellerProfile.correspondent || 'MTN_MOMO_CMR';

    // Persistance DB
    const transaction = await sequelize.transaction();
    let payout;
    try {
      payout = await Payout.create(
        {
          sellerId:      order.sellerId,
          reference:     `PAY-${uuidv4()}`,
          amount:        order.sellerAmount,
          currency:      'XAF',
          paymentMethod: 'pawapay',
          phoneNumber:   sellerProfile.phoneNumber,
          correspondent,
          status:        PAYOUT_STATUS.REQUESTED,
          requestedAt:   new Date(),
        },
        { transaction }
      );
      await PayoutOrder.create({ payoutId: payout.id, orderId: order.id, amount: order.sellerAmount }, { transaction });
      await transaction.commit();
    } catch (err) {
      if (transaction && !transaction.finished) await transaction.rollback();
      logger.error('payout.service.release_funds.db_failed', { error: err.message, orderId: order.id });
      return { success: false, error: 'Erreur interne création payout' };
    }

    const result = await initiatePayout({
      phoneNumber:   sellerProfile.phoneNumber,
      amount:        order.sellerAmount,
      payoutId:      payout.reference,
      sellerId:      order.sellerId,
      correspondent,
    });

    if (result.success) {
      await payout.update({ status: PAYOUT_STATUS.PROCESSING, providerPayoutId: result.payoutId || payout.reference });
      logger.info('payout.service.released', { orderId: order.id, sellerId: order.sellerId, amount: order.sellerAmount, payoutId: payout.id });
      return { success: true, payoutId: payout.id };
    }

    await payout.update({ status: PAYOUT_STATUS.FAILED, failureReason: result.error });
    return { success: false, error: result.error || 'Erreur PawaPay payout' };

  } catch (error) {
    logger.error('payout.service.release_funds.failed', { error: error.message, orderId: order.id });
    return { success: false, error: 'Erreur interne payout' };
  }
};


const getStatus = async (payoutId) => {
  return getPayoutStatus(payoutId);
};

module.exports = { getEligibleOrders, buildPreview, requestPayout, releaseFunds, getStatus };