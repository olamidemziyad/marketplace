'use strict';

const { createQueue, addJobSafely } = require('./base.queue');

const QUEUE_NAME = 'orderQueue';
const orderQueue = createQueue(QUEUE_NAME);

// Helper interne
// Tous les appelants externes passent par les fonctions nommees ci-dessous.
const safeAddJob = (name, data, opts) =>
  addJobSafely(orderQueue, QUEUE_NAME, name, data, opts);

// Options par defaut par criticite
// Les jobs de sync ont un retry plus souple.
const CRITICAL_JOB_OPTS = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: { count: 100 },
  removeOnFail:     { count: 500 },
};

const STANDARD_JOB_OPTS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 3000 },
  removeOnComplete: { count: 100 },
  removeOnFail:     { count: 200 },
};

// Enqueuing public API

/**
 * Declenche le reglement vendeur apres confirmation de reception par l'acheteur.
 * Appele dans order.service.js - confirmOrderReceived()
 *
 * @param {{ orderId: string, sellerId: string, sellerAmount: number }} data
 */
const enqueueOrderSettlement = (data, opts = {}) =>
  safeAddJob('settleOrder', data, { ...CRITICAL_JOB_OPTS, ...opts });

/**
 * Synchronise le statut d'un paiement PawaPay avec l'Order associe.
 * Appele depuis le webhook PawaPay ou un cron de reconciliation.
 *
 * @param {{ orderId: string, paymentId: string, sessionId: string }} data
 */
const enqueueOrderStatusSync = (data, opts = {}) =>
  safeAddJob('syncOrderStatus', data, { ...STANDARD_JOB_OPTS, ...opts });

/**
 * Appele dans order.service.js dans deux cas :
 *   1. cancelOrder()    - quand refundRequired = true (paiement deja encaisse)
 *   2. resolveDispute() - quand resolution === 'refund' (admin tranche en faveur acheteur)
 *
 * @param {{ orderId: string, buyerId: string, paymentId: string, amount: number, reason: string }} data
 */
const enqueueOrderRefund = (data, opts = {}) =>
  safeAddJob('refundOrder', data, { ...CRITICAL_JOB_OPTS, ...opts });

// Export
module.exports = {
  QUEUE_NAME,
  orderQueue,
  enqueueOrderSettlement,
  enqueueOrderStatusSync,
  enqueueOrderRefund,
};
