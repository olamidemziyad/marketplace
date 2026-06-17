'use strict';


const { Payment, Order, User }      = require('../models');
const { Op }                        = require('sequelize');
const { canAdminTransitionOrderStatus } = require('../utils/orderStatus');
const { getPagination, formatPage } = require('../utils/pagination');
const apiResponse                   = require('../utils/apiResponse');
const logger                        = require('../utils/logger');
const { initiateDeposit, getDepositStatus } = require('../services/pawapay.service');


const handleError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : undefined
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


const initiatePayment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { orderId, phoneNumber, paymentMethod, correspondent } = req.body;

    const order = await Order.findOne({ where: { id: orderId, buyerId: userId } });
    if (!order) return apiResponse.error(res, 'Commande introuvable', 404);

    const existingPayment = await Payment.findOne({ where: { orderId, status: 'success' } });
    if (existingPayment) return apiResponse.error(res, 'Cette commande est déjà payée', 400);

    const pendingPayment = await Payment.findOne({
      where: { orderId, status: { [Op.in]: ['pending', 'processing'] } },
    });
    if (pendingPayment) {
      return apiResponse.error(
        res,
        `Un paiement est déjà en cours pour cette commande (${pendingPayment.status})`,
        400
      );
    }

    const amount  = Math.round(Number(order.totalAmount));
    const payment = await Payment.create({
      orderId, userId, paymentMethod, amount,
      currency:  'XAF',
      phoneNumber,
      status:    'pending',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata:  { orderReference: order.id, initiatedBy: userId, initiatedAt: new Date(), correspondent },
    });

    await order.update({ paymentId: payment.id });

    const providerResult = await initiateDeposit({
      phoneNumber, amount, orderId: order.id, userId, paymentMethod, correspondent,
    });

    if (providerResult.success) {
      await payment.update({
        providerTransactionId: providerResult.depositId,
        status:                'processing',
        metadata: {
          ...payment.metadata,
          pawapayDepositId: providerResult.depositId,
          providerResponse: providerResult.data,
        },
      });

      return apiResponse.created(res, {
        paymentId:     payment.id,
        depositId:     providerResult.depositId,
        amount:        payment.amount,
        currency:      payment.currency,
        paymentMethod: payment.paymentMethod,
        status:        'processing',
        instructions:  `Un message de confirmation va être envoyé au ${phoneNumber}. Validez avec votre code PIN.`,
      }, 'Paiement initié avec succès');

    } else {
      await payment.update({ status: 'failed', failureReason: providerResult.error });
      return apiResponse.error(res, `Échec de l'initiation du paiement: ${providerResult.error}`, 400);
    }
  } catch (error) {
    return handleError(res, error, 'payment.initiate.failed');
  }
};


const getUserPayments = async (req, res) => {
  try {
    const { page, limit, status, paymentMethod } = req.validatedQuery || {};
    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

    const where = { userId: req.user.id };
    if (status)        where.status        = status;
    if (paymentMethod) where.paymentMethod = paymentMethod;

    const result = await Payment.findAndCountAll({
      where,
      include:  [{ model: Order, as: 'order', attributes: ['id', 'totalAmount', 'status', 'createdAt'] }],
      limit:    safeLimit,
      offset,
      order:    [['createdAt', 'DESC']],
      distinct: true,
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return apiResponse.paginated(res, items, pagination, 'Paiements récupérés avec succès');
  } catch (error) {
    return handleError(res, error, 'payment.get_user.failed');
  }
};


const getPaymentById = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    const payment = await Payment.findOne({
      where:   { id, userId: req.user.id },
      include: [{ model: Order, as: 'order', attributes: ['id', 'totalAmount', 'status', 'createdAt'] }],
    });

    if (!payment) return apiResponse.error(res, 'Paiement introuvable', 404);
    return apiResponse.success(res, payment, 'Paiement récupéré avec succès');
  } catch (error) {
    return handleError(res, error, 'payment.get_by_id.failed');
  }
};


const verifyPayment = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const payment = await Payment.findOne({ where: { id, userId: req.user.id } });
    if (!payment) return apiResponse.error(res, 'Paiement introuvable', 404);

    if (payment.status === 'success' && payment.verifiedAt) {
      return apiResponse.success(res, payment, 'Paiement déjà vérifié');
    }

    if (payment.providerTransactionId) {
      const result = await getDepositStatus(payment.providerTransactionId);

      if (result.success) {
        await payment.update({
          status:        result.internalStatus,
          verifiedAt:    new Date(),
          failureReason: result.data?.failureReason?.failureMessage || null,
          metadata: {
            ...payment.metadata,
            lastVerification: new Date(),
            providerStatus:   result.providerStatus,
            providerData:     result.data,
          },
        });

        if (result.internalStatus === 'success') {
          const order = await Order.findByPk(payment.orderId);
          if (order && canAdminTransitionOrderStatus(order.status, 'paid')) {
            await order.update({ status: 'paid', paymentId: payment.id });
          }
        }
      }
    }

    return apiResponse.success(res, payment, 'Statut du paiement vérifié');
  } catch (error) {
    return handleError(res, error, 'payment.verify.failed');
  }
};


const cancelPayment = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const payment = await Payment.findOne({ where: { id, userId: req.user.id } });
    if (!payment) return apiResponse.error(res, 'Paiement introuvable', 404);

    if (!['pending', 'processing'].includes(payment.status)) {
      return apiResponse.error(
        res,
        `Impossible d'annuler un paiement avec le statut: ${payment.status}`,
        400
      );
    }

    await payment.update({
      status:   'cancelled',
      metadata: { ...payment.metadata, cancelledAt: new Date(), cancelledBy: req.user.id },
    });

    return apiResponse.success(res, payment, 'Paiement annulé avec succès');
  } catch (error) {
    return handleError(res, error, 'payment.cancel.failed');
  }
};


const getAllPayments = async (req, res) => {
  try {
    const { page, limit, status, paymentMethod, startDate, endDate } = req.validatedQuery || {};
    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

    const where = {};
    if (status)        where.status        = status;
    if (paymentMethod) where.paymentMethod = paymentMethod;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate)   where.createdAt[Op.lte] = new Date(endDate);
    }

    const result = await Payment.findAndCountAll({
      where,
      include: [
        { model: Order, as: 'order', attributes: ['id', 'totalAmount', 'status'] },
        { model: User,  as: 'user',  attributes: ['id', 'name', 'email'] },
      ],
      limit:    safeLimit,
      offset,
      order:    [['createdAt', 'DESC']],
      distinct: true,
    });

    const stats = await Payment.findAll({
      where,
      attributes: [
        'status',
        [Payment.sequelize.fn('COUNT', Payment.sequelize.col('payments.id')), 'count'],
        [Payment.sequelize.fn('SUM',   Payment.sequelize.col('payments.amount')), 'totalAmount'],
      ],
      group: ['status'],
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return apiResponse.paginated(res, items, pagination, 'Paiements récupérés avec succès');
  } catch (error) {
    return handleError(res, error, 'payment.get_all.failed');
  }
};

module.exports = {
  initiatePayment,
  getUserPayments,
  getPaymentById,
  verifyPayment,
  cancelPayment,
  getAllPayments,
};