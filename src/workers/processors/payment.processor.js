'use strict';

const logger             = require('../../utils/logger');
const { Payment, Order } = require('../../models');

// Implémenté avec le même pattern que order.processor.js :
// - UnrecoverableError pour les erreurs métier (pas de retry)
// - throw normal pour les erreurs réseau/API (retry BullMQ)
// - requireFields pour valider les données du job

let UnrecoverableError;
try {
  ({ UnrecoverableError } = require('bullmq'));
} catch {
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


// handleVerifyPaymentStatus
// Vérifie le statut d'un paiement PawaPay en attente
// job.data = { paymentId, orderId, sessionId }

const handleVerifyPaymentStatus = async (job) => {
  const { paymentId, orderId, sessionId } = job.data;

  requireFields(job.data, ['paymentId', 'orderId'], 'verifyPaymentStatus');

  const payment = await Payment.findByPk(paymentId);
  if (!payment) {
    throw businessError(`[verifyPaymentStatus] Paiement introuvable: ${paymentId}`);
  }

  // Idempotence — paiement déjà traité
  if (['success', 'failed', 'refunded'].includes(payment.status)) {
    logger.info('worker.payment.verify.already_processed', {
      paymentId,
      status: payment.status,
      jobId:  job.id,
    });
    return { success: true, skipped: true, status: payment.status };
  }

  const order = await Order.findByPk(orderId);
  if (!order) {
    throw businessError(`[verifyPaymentStatus] Commande introuvable: ${orderId}`);
  }

  // TODO: const pawaPayStatus = await pawaPayService.getDepositStatus(payment.externalRef);
  // Mapping PawaPay → statut interne :
  // 'COMPLETED' → payment.status = 'success', order.status = 'paid'
  // 'FAILED'    → payment.status = 'failed'
  // 'PENDING'   → throw new Error (retry BullMQ via backoff)

  logger.info('worker.payment.verify.success', { paymentId, orderId, sessionId, jobId: job.id });
  return { success: true, paymentId, orderId };
};


// handleReconcilePayment
// Réconcilie un paiement désynchronisé entre PawaPay et la DB
// job.data = { paymentId, orderId }

const handleReconcilePayment = async (job) => {
  const { paymentId, orderId } = job.data;

  requireFields(job.data, ['paymentId', 'orderId'], 'reconcilePayment');

  const payment = await Payment.findByPk(paymentId);
  if (!payment) {
    throw businessError(`[reconcilePayment] Paiement introuvable: ${paymentId}`);
  }

  const order = await Order.findByPk(orderId);
  if (!order) {
    throw businessError(`[reconcilePayment] Commande introuvable: ${orderId}`);
  }

  // TODO: Comparer payment.status (DB) avec PawaPay API
  // const pawaPayStatus = await pawaPayService.getDepositStatus(payment.externalRef);
  // if (pawaPayStatus !== payment.status) { ... }

  logger.info('worker.payment.reconcile.success', { paymentId, orderId, jobId: job.id });
  return { success: true, paymentId, orderId };
};


// paymentProcessor — point d'entrée BullMQ

const paymentProcessor = async (job) => {
  logger.info('worker.payment.job.received', {
    jobName: job.name,
    jobId:   job.id,
  });

  try {
    switch (job.name) {
      case 'verifyPaymentStatus':
        return await handleVerifyPaymentStatus(job);

      case 'reconcilePayment':
        return await handleReconcilePayment(job);

      default:
        logger.warn('worker.payment.job.unknown', {
          jobName: job.name,
          jobId:   job.id,
        });
        return { success: true, skipped: true };
    }
  } catch (err) {
    if (err.name === 'UnrecoverableError') {
      logger.error('worker.payment.job.unrecoverable', {
        jobName: job.name,
        jobId:   job.id,
        error:   err.message,
      });
      throw err;
    }

    logger.error('worker.payment.job.failed', {
      jobName: job.name,
      jobId:   job.id,
      attempt: job.attemptsMade,
      error:   err.message,
    });
    throw err;
  }
};


module.exports = { paymentProcessor };