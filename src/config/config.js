'use strict';


const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const logger = require('../utils/logger');


/**
 * Sequelize CLI accepte undefined comme password vide en dev, mais certains
 * providers MySQL (PlanetScale, Aiven, Railway) refusent une connexion avec
 * password=undefined. La string vide '' est explicite et universellement acceptée.
 */
const resolvePassword = (suffix = '') => {
  const password = process.env[`DB_PASSWORD${suffix}`] || process.env.DB_PASSWORD;
  if (!password) {
    logger.warn('config.db.password.missing', { envSuffix: suffix || 'default' });
  }
  return password ?? '';
};


const buildConfig = (suffix = '', overrides = {}) => ({
  username: process.env[`DB_USER${suffix}`]  || process.env.DB_USER  || 'root',
  password: resolvePassword(suffix),
  database: process.env[`DB_NAME${suffix}`]  || process.env.DB_NAME  || 'marketplace_db',
  host:     process.env[`DB_HOST${suffix}`]  || process.env.DB_HOST  || '127.0.0.1',
  port:     Number(process.env[`DB_PORT${suffix}`] || process.env.DB_PORT || 3306),
  dialect:  'mysql',
  ...overrides,
});


module.exports = {

  development: buildConfig('', {
    logging: (msg) => logger.debug('sequelize.query', { sql: msg }),
    pool: {
      max:     5,
      min:     0,
      acquire: 30000,
      idle:    10000,
    },
  }),

  test: buildConfig('_TEST', {
    logging: false,
    pool: {
      max:     2,
      min:     0,
      acquire: 10000,
      idle:    5000,
    },
  }),

  production: buildConfig('_PROD', {
    logging: false,
    pool: {
      max:     20,
      min:     2,
      acquire: 30000,
      idle:    10000,
    },
    dialectOptions: {
      connectTimeout: 10000,
      ...(process.env.DB_SSL === 'true' && {
        ssl: { rejectUnauthorized: true },
      }),
    },
  }),
};