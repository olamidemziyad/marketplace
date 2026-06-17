'use strict';


const { Op }                       = require('sequelize');
const { Notification, User }       = require('../models');
const { getPagination, formatPage } = require('../utils/pagination');
const { NOTIFICATION_TYPES }       = require('../utils/constants');
const logger                       = require('../utils/logger');
const {
  sendPaymentSuccessEmail,
  sendPaymentFailedEmail,
  sendOrderCreatedEmail,
  sendOrderCompletedEmail,
  sendOrderCancelledEmail,
  sendRefundPendingEmail,
  sendNewOrderPaidEmail,
  sendTrackingAddedEmail,
  sendOrderDisputedEmail,
  sendDisputeResolvedEmail,
  sendNotificationEmail,
} = require('../workers/queues/email.queue');

// 1. try/catch autour de dispatchEmailForNotification dans notify()
//    → si l'email échoue, emailStatus est mis à 'failed' (pas une exception 500)
// 2. emailStatus mis à jour à 'sent' ou 'failed' après dispatch
// 3. emailStatus: null pour les notifications in_app uniquement

const CHANNELS = {
  IN_APP: 'in_app',
  EMAIL:  'email',
  BOTH:   'both',
};

const resolveChannel = (channel) => {
  const value = String(channel || CHANNELS.IN_APP).toLowerCase();
  if (Object.values(CHANNELS).includes(value)) return value;
  return CHANNELS.IN_APP;
};

const mapTypeToEmailQueue = async (type, payload) => {
  switch (String(type || '').toLowerCase()) {
    // Payment
    case 'payment_success':  return sendPaymentSuccessEmail(payload);
    case 'payment_failed':   return sendPaymentFailedEmail(payload);
    // Order — Acheteur
    case 'order_created':    return sendOrderCreatedEmail(payload);
    case 'order_completed':  return sendOrderCompletedEmail(payload);
    case 'order_cancelled':  return sendOrderCancelledEmail(payload);
    case 'refund_pending':   return sendRefundPendingEmail(payload);
    // Order — Vendeur
    case 'new_order_paid':   return sendNewOrderPaidEmail(payload);
    case 'tracking_added':   return sendTrackingAddedEmail(payload);
    // Litige
    case 'order_disputed':   return sendOrderDisputedEmail(payload);
    case 'dispute_resolved': return sendDisputeResolvedEmail(payload);
    // Générique
    default:                 return sendNotificationEmail(payload);
  }
};


// dispatchEmailForNotification
// Résout l'email du destinataire et envoie via la queue email

const dispatchEmailForNotification = async ({ notification, payload, explicitEmail }) => {
  let recipientEmail = explicitEmail || null;
  let recipientUser = null;

  if (notification.userId) {
    recipientUser = await User.findByPk(notification.userId, {
      attributes: ['id', 'name', 'email'],
    });
    recipientEmail = recipientEmail || recipientUser?.email || null;
  }

  if (!recipientEmail) {
    logger.warn('notification.dispatch.no_email', {
      notificationId: notification.id,
      type:           notification.type,
    });
    // Pas d'email destinataire → on marque failed pour ne pas rester en pending
    await notification.update({ emailStatus: 'failed' });
    return;
  }

  const emailPayload = {
    ...payload,
    email:          recipientEmail,
    recipientName:  payload.recipientName || recipientUser?.name || null,
    buyerName:      payload.buyerName     || recipientUser?.name || null,
    sellerName:     payload.sellerName    || recipientUser?.name || null,
    notificationId: notification.id,
  };

  await mapTypeToEmailQueue(notification.type, emailPayload);

  await notification.update({
    emailStatus: 'sent',
    sentAt:      new Date(),
  });
};


// createInAppNotification

const createInAppNotification = async ({ userId, type, payload, channel }) => {
  const resolvedChannel = resolveChannel(channel);

  // emailStatus null si in_app uniquement — pas d'email attendu
  const emailStatus = resolvedChannel === CHANNELS.IN_APP ? null : 'pending';

  return Notification.create({
    userId:      userId || null,
    type,
    payload:     payload || null,
    channel:     resolvedChannel,
    emailStatus,
  });
};


// notify
// Point d'entrée principal — utilisé par order.service, payment.service, etc.
//   → si l'email échoue, on loggue + on met emailStatus: 'failed'
//   → on ne lève plus d'exception (la notification DB est déjà créée)
//   → l'appelant reçoit la notification même si l'email a échoué

const notify = async ({
  userId,
  type,
  payload  = {},
  channel  = CHANNELS.IN_APP,
  email    = null,
}) => {
  const resolvedChannel = resolveChannel(channel);

  const notification = await createInAppNotification({
    userId,
    type,
    payload,
    channel: resolvedChannel,
  });

  if ([CHANNELS.EMAIL, CHANNELS.BOTH].includes(resolvedChannel)) {
    try {
      await dispatchEmailForNotification({
        notification,
        payload,
        explicitEmail: email,
      });
    } catch (emailError) {
      // On ne lève PAS l'exception — la notification est créée, seul l'email a raté
      logger.error('notification.email_dispatch.failed', {
        notificationId: notification.id,
        type:           notification.type,
        error:          emailError.message,
      });
      await notification.update({ emailStatus: 'failed' }).catch(() => {});
    }
  }

  return notification;
};


// getByUserId
// Récupère les notifications d'un user avec pagination
// Utilisé par notification.controller → GET /notifications

const getByUserId = async ({ userId, page = 1, limit = 20, unreadOnly = false }) => {
  const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

  const where = { userId };
  if (unreadOnly) where.readAt = null;

  const result = await Notification.findAndCountAll({
    where,
    order:    [['createdAt', 'DESC']],
    limit:    safeLimit,
    offset,
  });

  // compatible avec apiResponse.paginated() dans le controller
  return formatPage(result, safePage, safeLimit);
};


// getUnreadCount
// Compte les notifications non lues d'un user
// Utilisé par notification.controller → GET /notifications/count

const getUnreadCount = (userId) =>
  Notification.count({
    where: { userId, readAt: null },
  });


// markAsRead
// Marque une notification comme lue
// Utilisé par notification.controller → PATCH /notifications/:id/read

const markAsRead = async ({ notificationId, userId }) => {
  const notification = await Notification.findOne({
    where: { id: notificationId, userId },
  });

  if (!notification) return null;
  if (notification.readAt) return notification; // déjà lue → idempotent

  await notification.update({ readAt: new Date() });
  return notification;
};


// markAllAsRead
// Marque toutes les notifications d'un user comme lues
// Utilisé par notification.controller → PATCH /notifications/read-all

const markAllAsRead = async (userId) => {
  const [updatedCount] = await Notification.update(
    { readAt: new Date() },
    { where: { userId, readAt: null } }
  );
  return updatedCount;
};


// deleteNotification
// Supprime une notification (ownership vérifié)
// Utilisé par notification.controller → DELETE /notifications/:id

const deleteNotification = async ({ notificationId, userId }) => {
  const notification = await Notification.findOne({
    where: { id: notificationId, userId },
  });

  if (!notification) return null;

  await notification.destroy();
  return notification;
};


module.exports = {
  CHANNELS,
  NOTIFICATION_TYPES,
  notify,
  getByUserId,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};