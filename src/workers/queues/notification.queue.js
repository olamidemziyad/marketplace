'use strict';

const { createQueue, addJobSafely } = require('./base.queue');

const QUEUE_NAME = 'notificationQueue';
const notificationQueue = createQueue(QUEUE_NAME);

const safeAddJob = (name, data, opts) =>
  addJobSafely(notificationQueue, QUEUE_NAME, name, data, opts);

const STANDARD_JOB_OPTS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 3000 },
  removeOnComplete: { count: 100 },
  removeOnFail:     { count: 200 },
};

/**
 * Déclenche le dispatch d'une notification.
 * Le processor résout ensuite le canal cible (in_app/email/both).
 *
 * @param {{ notificationId?: string, userId?: string, type?: string, payload?: object }} data
 * @param {import('bullmq').JobsOptions} [opts]
 */
const enqueueNotificationDispatch = (data, opts = {}) =>
  safeAddJob('dispatchNotification', data, { ...STANDARD_JOB_OPTS, ...opts });

module.exports = {
  QUEUE_NAME,
  notificationQueue,
  enqueueNotificationDispatch,
};
