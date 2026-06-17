'use strict';

const { Queue } = require('bullmq');
const { hasRedisConnection, buildQueueOptions } = require('../../config/bullmq');
const logger = require('../../utils/logger');

const createQueue = (name, overrides = {}) => {
  if (!hasRedisConnection) {
    logger.warn('queue.disabled.redis_unavailable', { queue: name });
    return null;
  }

  const queue = new Queue(name, buildQueueOptions(overrides));
  queue.on('error', (error) => {
    logger.error('queue.error', { queue: name, error: error.message });
  });

  logger.info('queue.initialized', { queue: name });
  return queue;
};

const addJobSafely = async (queue, queueName, name, data, opts = {}) => {
  if (!queue) {
    logger.warn('queue.job.skipped.redis_unavailable', { queue: queueName, job: name });
    return null;
  }

  // Si Redis tombe après l'initialisation, l'erreur est loggée
  // et le caller reçoit null au lieu d'une exception non gérée
  try {
    return await queue.add(name, data, opts);
  } catch (error) {
    logger.error('queue.job.add.failed', {
      queue: queueName,
      job:   name,
      error: error.message,
    });
    return null;
  }
};

module.exports = {
  createQueue,
  addJobSafely,
};