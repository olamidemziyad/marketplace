'use strict';

const logger         = require('../../utils/logger');
const { Order, Payment } = require('../../models');
const { canAdminTransitionOrderStatus } = require('../../utils/orderStatus');
const refundService = require('../../services/refund.service');

// On lève une UnrecoverableError pour signaler à BullMQ d'arrêter les retries.
// Si la dépendance BullMQ n'est pas disponible ici, on utilise un flag sur l'erreur.

let UnrecoverableError;
try {
  ({ UnrecoverableError } = require('bullmq'));
} catch {
  // Fallback si BullMQ n'est pas importable depuis ce contexte
  UnrecoverableError = class UnrecoverableError extends Error {
    constructor(msg) { super(msg); this.name = 'UnrecoverableError'; }
  };
}

const businessError = (message) => new UnrecoverableError(message);


const requireFields = (data, fields, jobName) => {
  for (const field of fields) {
    if (!data[field]) {
      throw businessError(
        `[${jobName}] Champ requis manquant: "${field}" — job abandonné sans retry`
      );
    }
  }
};


/**
 * Déclenche le règlement vendeur après confirmation de réception acheteur.
 * Enqueué par order.service.js → confirmOrderReceived()
 *
 * Données attendues : { orderId, sellerId, sellerAmount }
 */
const handleSettleOrder = async (job) => {
  const { orderId, sellerId, sellerAmount } = job.data;

  requireFields(job.data, ['orderId', 'sellerId', 'sellerAmount'], 'settleOrder');

  // Vérification de l'état de la commande
  const order = await Order.findByPk(orderId);
  if (!order) {
    throw businessError(`[settleOrder] Commande introuvable: ${orderId}`);
  }
  if (order.status !== 'completed') {
    throw businessError(
      `[settleOrder] Commande ${orderId} non complétée (statut: ${order.status}) — abandon`
    );
  }

  // TODO: payoutService.releaseFunds({ orderId, sellerId, sellerAmount })
  // Exemple d'appel futur :
  // const result = await payoutService.releaseFunds({ orderId, sellerId, sellerAmount });
  // await Commission.update({ status: 'settled' }, { where: { orderId } });

  logger.info('worker.order.settle.success', { orderId, sellerId, sellerAmount });
  return { success: true, orderId, sellerId, sellerAmount };
};


/**
 * Synchronise le statut d'un paiement PawaPay avec la commande associée.
 * Appelé depuis le webhook PawaPay ou un cron de réconciliation.
 *
 * Données attendues : { orderId, paymentId, sessionId }
 */
const handleSyncOrderStatus = async (job) => {
  const { orderId, paymentId, sessionId } = job.data;

  requireFields(job.data, ['orderId', 'paymentId'], 'syncOrderStatus');

  const order = await Order.findByPk(orderId);
  if (!order) {
    throw businessError(`[syncOrderStatus] Commande introuvable: ${orderId}`);
  }

  const payment = await Payment.findByPk(paymentId);
  if (!payment) {
    throw businessError(`[syncOrderStatus] Paiement introuvable: ${paymentId}`);
  }

  // TODO: const pawaPayStatus = await pawaPayService.getDepositStatus(payment.externalRef);
  // Mapping PawaPay → statut interne :
  // 'COMPLETED' → payment.status = 'success', order.status = 'paid'
  // 'FAILED'    → payment.status = 'failed'
  // 'PENDING'   → rien, le job sera retenté via backoff

  // pour que BullMQ retente selon les opts définis dans order.queue.js.
  // Exemple :
  // if (pawaPayStatus === 'PENDING') {
  //   throw new Error('[syncOrderStatus] Paiement encore en attente — retry prévu');
  // }

  // Transition de statut validée avant update
  // if (pawaPayStatus === 'COMPLETED' && canAdminTransitionOrderStatus(order.status, 'paid')) {
  //   await order.update({ status: 'paid' });
  //   await payment.update({ status: 'success' });
  // }

  logger.info('worker.order.sync.success', { orderId, paymentId, sessionId });
  return { success: true, orderId, paymentId };
};


/**
 * Enqueué par order.service.js dans deux cas :
 *   1. cancelOrder()    → refundRequired = true
 *   2. resolveDispute() → resolution === 'refund'
 *
 * Données attendues : { orderId, buyerId, paymentId, amount, reason }
 */
const handleRefundOrder = async (job) => {
  const { orderId, buyerId, paymentId, amount, reason } = job.data;

  requireFields(job.data, ['orderId', 'buyerId', 'paymentId', 'amount'], 'refundOrder');

  const order = await Order.findByPk(orderId);
  if (!order) {
    throw businessError(`[refundOrder] Commande introuvable: ${orderId}`);
  }
  if (!['cancelled', 'disputed', 'refunded'].includes(order.status)) {
    throw businessError(
      `[refundOrder] Statut inattendu pour remboursement: ${order.status} — abandon`
    );
  }

  const payment = await Payment.findByPk(paymentId);
  if (!payment) {
    throw businessError(`[refundOrder] Paiement introuvable: ${paymentId}`);
  }
  if (!['success', 'completed'].includes(payment.status)) {
    throw businessError(
      `[refundOrder] Paiement non encaissé (statut: ${payment.status}) — rien à rembourser`
    );
  }

  const refundResult = await refundService.initiate(order, { paymentId, amount, reason });
  if (!refundResult.success) {
    const message = `[refundOrder] ${refundResult.error || 'Remboursement echoue'}`;
    if ((refundResult.statusCode || 500) < 500) {
      throw businessError(message);
    }
    throw new Error(message);
  }

  logger.info('worker.order.refund.success', {
    orderId,
    buyerId,
    paymentId,
    amount,
    reason,
    refundId: refundResult.refundId,
    refundStatus: refundResult.status,
  });
  return { success: true, orderId, paymentId, amount, refundId: refundResult.refundId };
};


/**
 */
const orderProcessor = async (job) => {
  logger.info('worker.order.job.received', { jobName: job.name, jobId: job.id });

  try {
    switch (job.name) {
      case 'settleOrder':
        return await handleSettleOrder(job);

      case 'syncOrderStatus':
        return await handleSyncOrderStatus(job);

      case 'refundOrder':
        return await handleRefundOrder(job);

      default:
        logger.warn('worker.order.job.unknown', { jobName: job.name, jobId: job.id });
        return { success: true, skipped: true };
    }
  } catch (err) {
    // marquer le job comme failed sans retry.
    if (err.name === 'UnrecoverableError') {
      logger.error('worker.order.job.unrecoverable', {
        jobName: job.name,
        jobId:   job.id,
        error:   err.message,
      });
      throw err; // BullMQ détecte UnrecoverableError et arrête les retries
    }

    // Erreur réseau / externe (API PawaPay down, timeout DB…) :
    // on loggue et on relance pour que BullMQ retente selon le backoff défini.
    logger.error('worker.order.job.failed', {
      jobName:  job.name,
      jobId:    job.id,
      attempt:  job.attemptsMade,
      error:    err.message,
    });
    throw err;
  }
};

module.exports = {
  orderProcessor,
};
