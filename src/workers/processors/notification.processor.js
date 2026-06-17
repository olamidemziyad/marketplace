'use strict';

const { Notification, User } = require('../../models');
const logger                  = require('../../utils/logger');
const {
  sendPaymentSuccessEmail,
  sendPaymentFailedEmail,
  sendNewOrderPaidEmail,
  sendOrderCreatedEmail,
  sendNotificationEmail,
} = require('../queues/email.queue');

// mapTypeToEmailQueue
// Aligné avec email.queue.js et notification.service.js
// sendOrderPaidEmail n'existe plus dans email.queue.js

const mapTypeToEmailQueue = async (type, payload) => {
  switch (String(type || '').toLowerCase()) {
    case 'payment_success': return sendPaymentSuccessEmail(payload);
    case 'payment_failed':  return sendPaymentFailedEmail(payload);
    case 'new_order_paid':  return sendNewOrderPaidEmail(payload);
    case 'order_created':   return sendOrderCreatedEmail(payload);
    default:                return sendNotificationEmail(payload);
  }
};


// handleDispatchNotification
// job.data = { notificationId, payload, explicitEmail }

const handleDispatchNotification = async (job) => {
  const { notificationId, payload = {}, explicitEmail = null } = job.data;

  if (!notificationId) {
    logger.error('worker.notification.missing_id', { jobId: job.id });
    return { success: false, reason: 'missing_notificationId' };
  }

  const notification = await Notification.findByPk(notificationId);

  if (!notification) {
    logger.warn('worker.notification.not_found', { notificationId, jobId: job.id });
    return { success: false, reason: 'notification_not_found' };
  }

  // Idempotence — ne pas re-dispatcher un email déjà envoyé
  if (notification.emailStatus === 'sent') {
    logger.info('worker.notification.already_sent', { notificationId, jobId: job.id });
    return { success: true, skipped: true };
  }

  // Résoudre l'email du destinataire
  let recipientEmail = explicitEmail || null;

  if (!recipientEmail && notification.userId) {
    const user = await User.findByPk(notification.userId, {
      attributes: ['id', 'email', 'name'],
    });
    recipientEmail = user?.email || null;
  }

  if (!recipientEmail) {
    logger.warn('worker.notification.no_recipient', { notificationId, jobId: job.id });
    await notification.update({ emailStatus: 'failed' });
    return { success: false, reason: 'no_recipient_email' };
  }

  // Dispatcher l'email
  try {
    await mapTypeToEmailQueue(notification.type, {
      ...payload,
      email:          recipientEmail,
      notificationId: notification.id,
    });

    await notification.update({
      emailStatus: 'sent',
      sentAt:      new Date(),
    });

    logger.info('worker.notification.dispatched', {
      notificationId,
      type:  notification.type,
      jobId: job.id,
    });

    return { success: true };

  } catch (emailError) {
    await notification.update({ emailStatus: 'failed' });

    logger.error('worker.notification.dispatch_failed', {
      notificationId,
      type:  notification.type,
      error: emailError.message,
      jobId: job.id,
    });

    // throw → BullMQ retry automatique
    throw emailError;
  }
};


// notificationProcessor — point d'entrée BullMQ

const notificationProcessor = async (job) => {
  logger.info('worker.notification.job.received', {
    jobName: job.name,
    jobId:   job.id,
  });

  switch (job.name) {
    case 'dispatchNotification':
      return handleDispatchNotification(job);

    default:
      logger.warn('worker.notification.job.unknown', {
        jobName: job.name,
        jobId:   job.id,
      });
      return { success: true, skipped: true };
  }
};


module.exports = { notificationProcessor };