'use strict';

const { createQueue, addJobSafely } = require('./base.queue');

const QUEUE_NAME = 'emailQueue';
const emailQueue = createQueue(QUEUE_NAME);


const safeAddJob = (name, data, opts) =>
  addJobSafely(emailQueue, QUEUE_NAME, name, data, opts);


/** Emails financiers / transactionnels (paiement, remboursement, commande). */
const CRITICAL_EMAIL_OPTS = {
  attempts:         5,
  backoff:          { type: 'exponential', delay: 5000 },
  removeOnComplete: { count: 100 },
  removeOnFail:     { count: 500 },
};

/** Emails informatifs (tracking, statut, notifications). */
const STANDARD_EMAIL_OPTS = {
  attempts:         3,
  backoff:          { type: 'exponential', delay: 3000 },
  removeOnComplete: { count: 100 },
  removeOnFail:     { count: 200 },
};


/**
 * Paiement confirmé → acheteur.
 * @param {{ email, buyerName, orderId, amount, currency, paymentMethod }} data
 */
const sendPaymentSuccessEmail = (data, opts = {}) =>
  safeAddJob('paymentSuccess', data, { ...CRITICAL_EMAIL_OPTS, ...opts });

/**
 * Paiement échoué → acheteur.
 * @param {{ email, buyerName, orderId, amount, currency, failureReason }} data
 */
const sendPaymentFailedEmail = (data, opts = {}) =>
  safeAddJob('paymentFailed', data, { ...CRITICAL_EMAIL_OPTS, ...opts });


/**
 * Notifie l'acheteur que sa commande est créée et en attente de traitement.
 * @param {{ email, buyerName, orderNumber, totalAmount, currency, ordersCount }} data
 */
const sendOrderCreatedEmail = (data, opts = {}) =>
  safeAddJob('orderCreated', data, { ...CRITICAL_EMAIL_OPTS, ...opts });

/**
 * Commande complétée (acheteur a confirmé la réception) → vendeur.
 * @param {{ email, sellerName, orderNumber, orderId, sellerAmount, currency }} data
 */
const sendOrderCompletedEmail = (data, opts = {}) =>
  safeAddJob('orderCompleted', data, { ...CRITICAL_EMAIL_OPTS, ...opts });

/**
 * Commande annulée → acheteur et/ou vendeur.
 * @param {{ email, recipientName, orderNumber, orderId, reason, refundRequired }} data
 */
const sendOrderCancelledEmail = (data, opts = {}) =>
  safeAddJob('orderCancelled', data, { ...STANDARD_EMAIL_OPTS, ...opts });

/**
 * Remboursement initié → acheteur.
 * @param {{ email, buyerName, orderNumber, amount, currency }} data
 */
const sendRefundPendingEmail = (data, opts = {}) =>
  safeAddJob('refundPending', data, { ...CRITICAL_EMAIL_OPTS, ...opts });


/**
 * @param {{ email, sellerName, orderNumber, orderId, buyerName, amount, currency }} data
 */
const sendNewOrderPaidEmail = (data, opts = {}) =>
  safeAddJob('newOrderPaid', data, { ...CRITICAL_EMAIL_OPTS, ...opts });

/**
 * @param {{ email, buyerName, orderNumber, orderId, trackingNumber }} data
 */
const sendTrackingAddedEmail = (data, opts = {}) =>
  safeAddJob('trackingAdded', data, { ...STANDARD_EMAIL_OPTS, ...opts });


/**
 * Litige ouvert → vendeur + admins.
 * @param {{ email, recipientName, orderNumber, orderId, reason }} data
 */
const sendOrderDisputedEmail = (data, opts = {}) =>
  safeAddJob('orderDisputed', data, { ...STANDARD_EMAIL_OPTS, ...opts });

/**
 * Litige résolu → acheteur et vendeur.
 * @param {{ email, recipientName, orderNumber, orderId, resolution, notes }} data
 */
const sendDisputeResolvedEmail = (data, opts = {}) =>
  safeAddJob('disputeResolved', data, { ...STANDARD_EMAIL_OPTS, ...opts });


/**
 * Email déclenché depuis une Notification en base (notificationId requis).
 * @param {{ notificationId: string }} data
 */
const sendNotificationEmail = (data, opts = {}) =>
  safeAddJob('notificationEmail', data, { ...STANDARD_EMAIL_OPTS, ...opts });


module.exports = {
  QUEUE_NAME,
  emailQueue,
  // Payment
  sendPaymentSuccessEmail,
  sendPaymentFailedEmail,
  // Order — Acheteur
  sendOrderCreatedEmail,
  sendOrderCompletedEmail,
  sendOrderCancelledEmail,
  sendRefundPendingEmail,
  // Order — Vendeur
  sendNewOrderPaidEmail,
  sendTrackingAddedEmail,
  // Litige
  sendOrderDisputedEmail,
  sendDisputeResolvedEmail,
  // Générique
  sendNotificationEmail,
};