'use strict';

const { createQueue, addJobSafely } = require('./base.queue');

const QUEUE_NAME = 'paymentQueue';
const paymentQueue = createQueue(QUEUE_NAME);

const safeAddJob = (name, data, opts) =>
  addJobSafely(paymentQueue, QUEUE_NAME, name, data, opts);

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

/**
 * Vérifie le statut provider d'un paiement précis.
 *
 * @param {{ paymentId?: string, depositId?: string, orderId?: string }} data
 * @param {import('bullmq').JobsOptions} [opts]
 */
const enqueuePaymentVerification = (data, opts = {}) =>
  safeAddJob('verifyPaymentStatus', data, { ...CRITICAL_JOB_OPTS, ...opts });

/**
 * Lance une réconciliation paiement plus générale.
 * Job standard : utile pour les traitements planifiés ou de rattrapage.
 *
 * @param {object} data
 * @param {import('bullmq').JobsOptions} [opts]
 */
const enqueuePaymentReconciliation = (data, opts = {}) =>
  safeAddJob('reconcilePayment', data, { ...STANDARD_JOB_OPTS, ...opts });

module.exports = {
  QUEUE_NAME,
  paymentQueue,
  enqueuePaymentVerification,
  enqueuePaymentReconciliation,
};
