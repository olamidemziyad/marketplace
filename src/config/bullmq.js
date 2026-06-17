'use strict';

const redis  = require('./redis');
const logger = require('../utils/logger');

// hasRedisConnection indique qu'un client existe ; isRedisReady vérifie l'état runtime.

const hasRedisConnection = Boolean(redis);

/**
 * Vérifie si la connexion Redis est opérationnelle au moment de l'appel.
 * À utiliser dans les workers/queues avant d'envoyer des jobs.
 * @returns {boolean}
 */
const isRedisReady = () => {
  if (!redis) return false;
  return typeof redis.status === 'undefined' || redis.status === 'ready';
};

if (!hasRedisConnection) {
  logger.warn('bullmq.redis.unavailable', { reason: 'Redis client is null (test env ?)' });
} else {
  logger.info('bullmq.redis.configured', { status: redis.status ?? 'unknown' });
}


const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type:  'exponential',
    delay: 2000,
  },
  removeOnComplete: {
    age:   3600,  // 1h
    count: 100,
  },
  removeOnFail: {
    age:   86400, // 24h
    count: 500,
  },
};


const buildQueueOptions = (overrides = {}) => {
  const { defaultJobOptions: jobOverrides, ...restOverrides } = overrides;

  return {
    connection: redis,
    defaultJobOptions: {
      ...defaultJobOptions,
      ...(jobOverrides || {}),
    },
    ...restOverrides,
  };
};


const buildWorkerOptions = (overrides = {}) => ({
  connection:  redis,
  concurrency: 1, // défaut conservateur ; email worker override à 5
  ...overrides,
});


module.exports = {
  hasRedisConnection,
  isRedisReady,
  defaultJobOptions,
  buildQueueOptions,
  buildWorkerOptions,
};
