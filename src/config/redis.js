'use strict';

const IORedis = require('ioredis');
const logger  = require('../utils/logger');


/**
 * Attache les événements ioredis pour monitorer la connexion en production.
 */
const attachRedisEvents = (client, label) => {
  client.on('connect', () =>
    logger.info('redis.connecting', { label })
  );
  client.on('ready', () =>
    logger.info('redis.ready', { label })
  );
  client.on('error', (err) =>
    logger.error('redis.error', { label, error: err.message })
  );
  client.on('close', () =>
    logger.warn('redis.connection_closed', { label })
  );
  client.on('reconnecting', () =>
    logger.warn('redis.reconnecting', { label })
  );
  client.on('end', () =>
    logger.warn('redis.connection_ended', { label })
  );
};


/**
 * maxRetriesPerRequest: null — requis par BullMQ.
 * Sans cette option, ioredis lève une erreur sur les commandes en attente
 * lors d'une reconnexion, ce qui fait crasher les workers BullMQ.
 */
const COMMON_OPTIONS = {
  maxRetriesPerRequest: null,
};


let redisConnection;

if (process.env.NODE_ENV === 'test') {
  redisConnection = null;
  logger.info('redis.disabled', { reason: 'test environment' });

} else if (process.env.REDIS_URL) {
  // Production (Railway, Render, etc.)
  redisConnection = new IORedis(process.env.REDIS_URL, COMMON_OPTIONS);
  attachRedisEvents(redisConnection, 'prod');
  logger.info('redis.init', { mode: 'production', source: 'REDIS_URL' });

} else {
  //         Évite le fallback silencieux sur 127.0.0.1 en production
  if (process.env.NODE_ENV === 'production') {
    logger.warn('redis.no_url_in_production', {
      message: 'REDIS_URL non défini en production — fallback sur 127.0.0.1:6379',
    });
  }

  redisConnection = new IORedis({
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    ...COMMON_OPTIONS,
  });
  attachRedisEvents(redisConnection, 'local');
  logger.info('redis.init', {
    mode: 'local',
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: process.env.REDIS_PORT || 6379,
  });
}

module.exports = redisConnection;