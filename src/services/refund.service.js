'use strict';

const { Op } = require('sequelize'); 
const crypto = require('crypto');
const { Payment, Order, Refund, sequelize } = require('../models');
const pawapay = require('./pawapay.service');
const createError = require('../utils/createError');
const logger = require('../utils/logger');
const { getPagination, formatPage } = require('../utils/pagination');

const ACTIVE_REFUND_STATUSES = ['requested', 'processing', 'refunded'];
const REFUNDABLE_PAYMENT_STATUSES = ['success'];
const VALID_REFUND_STATUSES = ['requested', 'processing', 'refunded', 'failed'];

const toIntegerAmount = (value, fallback) => {
  const amount = value === undefined || value === null ? fallback : value;
  return Math.round(Number(amount));
};

const sumRefundedAmount = async (paymentId, transaction) => {
  const total = await Refund.sum('amount', {
    where: {
      paymentId,
      status: { [Op.in]: ACTIVE_REFUND_STATUSES },
    },
    transaction,
  });

  return Number(total || 0);
};

const cryptoRandomId = () => {
  return crypto.randomUUID();
};

const buildRefundReference = () => `REF-${cryptoRandomId()}`;



const mapInternalRefundStatus = (internalStatus) => {
  if (internalStatus === 'success') return 'refunded';
  if (internalStatus === 'failed') return 'failed';
  return 'processing';
};

const getProviderFailure = (result) =>
  result.error ||
  result.details?.failureReason?.failureMessage ||
  result.details?.rejectionReason?.rejectionMessage ||
  result.details?.message ||
  'Erreur PawaPay lors du remboursement';

const updatePaymentAndOrderAfterRefund = async ({ payment, order, refund, transaction }) => {
  const refundedAmount = await sumRefundedAmount(payment.id, transaction);
  const isFullyRefunded = refundedAmount >= payment.amount;

  if (refund.status === 'refunded' && isFullyRefunded) {
    await payment.update({ status: 'refunded' }, { transaction });
    await order.update({ status: 'refunded' }, { transaction });
  } else if (refund.status === 'processing' && isFullyRefunded) {
    await payment.update({ status: 'processing' }, { transaction });
  } else if (refund.status === 'failed' && payment.status === 'processing') {
    await payment.update({ status: 'success' }, { transaction });
  }
};

const createRefundRecord = async ({ paymentId, reason, amount }) => {
  const transaction = await sequelize.transaction();

  try {
    const payment = await Payment.findByPk(paymentId, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!payment) {
      throw createError('Paiement introuvable', 404, 'REFUND_PAYMENT_NOT_FOUND');
    }

    if (!REFUNDABLE_PAYMENT_STATUSES.includes(payment.status)) {
      throw createError(
        'Seuls les paiements confirmes peuvent etre rembourses',
        400,
        'REFUND_PAYMENT_NOT_SUCCESS'
      );
    }

    if (!payment.providerTransactionId) {
      throw createError(
        'ID transaction PawaPay manquant sur le paiement',
        400,
        'REFUND_MISSING_PROVIDER_ID'
      );
    }

    const order = await Order.findByPk(payment.orderId, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!order) {
      throw createError('Commande introuvable', 404, 'REFUND_ORDER_NOT_FOUND');
    }

    const refundAmount = toIntegerAmount(amount, payment.amount);
    if (!Number.isInteger(refundAmount) || refundAmount <= 0) {
      throw createError(
        'Le montant du remboursement doit etre un entier positif',
        400,
        'REFUND_INVALID_AMOUNT'
      );
    }

    const alreadyReserved = await sumRefundedAmount(payment.id, transaction);
    const remainingAmount = payment.amount - alreadyReserved;
    if (refundAmount > remainingAmount) {
      throw createError(
        'Le montant du remboursement depasse le solde remboursable',
        400,
        'REFUND_AMOUNT_EXCEEDED'
      );
    }

    const refund = await Refund.create(
      {
        paymentId: payment.id,
        orderId: order.id,
        reference: buildRefundReference(),
        amount: refundAmount,
        currency: payment.currency || 'XAF',
        status: 'requested',
        reason: reason || null,
        requestedAt: new Date(),
        metadata: {
          remainingBeforeRefund: remainingAmount,
        },
      },
      { transaction }
    );

    await transaction.commit();
    return { payment, order, refund };
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};

const submitRefundToProvider = async ({ payment, order, refund, reason }) => {
  const result = await pawapay.initiateRefund({
    refundId: refund.reference,
    depositId: payment.providerTransactionId,
    amount: refund.amount,
    currency: refund.currency || 'XAF',
    metadata: {
      paymentId: payment.id,
      orderId: order.id,
      refundId: refund.id,
      reason: reason || refund.reason || '',
    },
  });

  if (!result.success) {
    await refund.update({
      status: 'failed',
      failureReason: getProviderFailure(result),
      providerStatus: result.providerStatus || null,
      metadata: {
        ...(refund.metadata || {}),
        providerError: result.details || null,
      },
    });

    throw createError(getProviderFailure(result), 502, 'REFUND_PROVIDER_ERROR');
  }

  const status = mapInternalRefundStatus(result.internalStatus);
  const transaction = await sequelize.transaction();

  try {
    const lockedRefund = await Refund.findByPk(refund.id, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const lockedPayment = await Payment.findByPk(payment.id, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const lockedOrder = await Order.findByPk(order.id, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    await lockedRefund.update(
      {
        status,
        providerRefundId: result.refundId || refund.reference,
        providerStatus: result.providerStatus || null,
        refundedAt: status === 'refunded' ? new Date() : null,
        metadata: {
          ...(lockedRefund.metadata || {}),
          providerResponse: result.data || null,
        },
      },
      { transaction }
    );

    await updatePaymentAndOrderAfterRefund({
      payment: lockedPayment,
      order: lockedOrder,
      refund: lockedRefund,
      transaction,
    });

    await transaction.commit();

    logger.info('refund.service.submitted', {
      refundId: refund.id,
      paymentId: payment.id,
      providerStatus: result.providerStatus,
      status,
    });

    return {
      payment: lockedPayment,
      order: lockedOrder,
      refund: lockedRefund,
      refundId: lockedRefund.id,
      providerStatus: result.providerStatus || null,
      isProcessing: status === 'processing',
      isCompleted: status === 'refunded',
      internalStatus: status,
    };
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};

const createRefund = async ({ paymentId, reason, amount }) => {
  try {
    const { payment, order, refund } = await createRefundRecord({ paymentId, reason, amount });
    return await submitRefundToProvider({ payment, order, refund, reason });
  } catch (error) {
    if (error.statusCode) throw error;

    logger.error('refund.service.create.failed', { error: error.message, paymentId });
    throw createError(
      'Erreur interne lors de la creation du remboursement',
      500,
      'REFUND_INTERNAL_ERROR'
    );
  }
};

const initiate = async (order, options = {}) => {
  try {
    const paymentId = options.paymentId || order.paymentId;
    const payment = paymentId
      ? await Payment.findByPk(paymentId)
      : await Payment.findOne({ where: { orderId: order.id, status: 'success' } });

    if (!payment) {
      return { success: false, error: 'Paiement introuvable pour cette commande' };
    }

    const result = await createRefund({
      paymentId: payment.id,
      amount: options.amount || order.totalAmount,
      reason: options.reason || 'Remboursement automatique',
    });

    return {
      success: true,
      refundId: result.refund.id,
      providerStatus: result.providerStatus,
      status: result.internalStatus,
      isProcessing: result.isProcessing,
      isCompleted: result.isCompleted,
    };
  } catch (error) {
    logger.error('refund.service.initiate.failed', {
      error: error.message,
      orderId: order.id,
      paymentId: options.paymentId || order.paymentId,
    });

    return {
      success: false,
      error: error.message || 'Erreur interne remboursement',
      statusCode: error.statusCode || 500,
      errorCode: error.errorCode,
    };
  }
};

const getStatus = async (refundId) => {
  const refund = await Refund.findOne({
    where: {
      [Op.or]: [
        { id: refundId },
        { reference: refundId },
        { providerRefundId: refundId },
      ],
    },
  });

  if (!refund) {
    throw createError('Remboursement introuvable', 404, 'REFUND_NOT_FOUND');
  }

  const providerId = refund.providerRefundId || refund.reference;
  const result = await pawapay.getRefundStatus(providerId);
  if (!result.success) {
    return { success: false, error: result.error || 'Erreur PawaPay', refund };
  }

  const status = mapInternalRefundStatus(result.internalStatus);
  const transaction = await sequelize.transaction();

  try {
    const lockedRefund = await Refund.findByPk(refund.id, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const payment = await Payment.findByPk(refund.paymentId, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const order = await Order.findByPk(refund.orderId, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    await lockedRefund.update(
      {
        status,
        providerStatus: result.providerStatus || null,
        refundedAt: status === 'refunded' ? new Date() : lockedRefund.refundedAt,
        metadata: {
          ...(lockedRefund.metadata || {}),
          providerStatusResponse: result.data || null,
        },
      },
      { transaction }
    );

    await updatePaymentAndOrderAfterRefund({
      payment,
      order,
      refund: lockedRefund,
      transaction,
    });

    await transaction.commit();
    return { success: true, status, providerStatus: result.providerStatus, refund: lockedRefund };
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};

const listAllRefunds = async ({ page, limit, status, orderId, paymentId } = {}) => {
  const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit });
  const where = {};

  if (status && VALID_REFUND_STATUSES.includes(status)) where.status = status;
  if (orderId) where.orderId = orderId;
  if (paymentId) where.paymentId = paymentId;

  const result = await Refund.findAndCountAll({
    where,
    include: [
      { model: Order, as: 'order' },
      { model: Payment, as: 'payment' },
    ],
    limit: safeLimit,
    offset,
    order: [['createdAt', 'DESC']],
    distinct: true,
  });

  return formatPage(result, safePage, safeLimit);
};

module.exports = { createRefund, initiate, getStatus, listAllRefunds };
