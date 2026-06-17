'use strict';

const { Sequelize } = require('sequelize');
const logger        = require('../utils/logger');

const ENV = process.env.NODE_ENV || 'development';


const POOL_CONFIG = {
  development: { max: 5,  min: 0, acquire: 30000, idle: 10000 },
  test:        { max: 2,  min: 0, acquire: 10000, idle: 5000  },
  production:  { max: 20, min: 2, acquire: 30000, idle: 10000 },
};

const pool = POOL_CONFIG[ENV] || POOL_CONFIG.development;


const logging = ENV === 'development'
  ? (msg) => logger.debug('sequelize.query', { sql: msg })
  : false;

//         Peut être désactivé via DB_SSL_REJECT=false pour certains providers
//         (ex: Railway dev sans cert valide) — jamais en production.

const sslOptions = process.env.DB_SSL === 'true'
  ? {
      ssl: {
        rejectUnauthorized: process.env.DB_SSL_REJECT !== 'false',
      },
    }
  : {};


let sequelize;

if (process.env.DATABASE_URL) {
  // Mode production (Railway, Render, PlanetScale, Aiven…)
  // Nettoyage des paramètres ?ssl-mode=... qui causent des warnings mysql2
  const cleanedUrl = process.env.DATABASE_URL.split('?')[0];

  sequelize = new Sequelize(cleanedUrl, {
    dialect:        'mysql',
    logging,
    pool,
    dialectOptions: { connectTimeout: 10000, ...sslOptions },
  });

  logger.info('database.init', { mode: 'DATABASE_URL', env: ENV });

} else {
  // Mode local / variables séparées
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
      host:           process.env.DB_HOST     || '127.0.0.1',
      port:           Number(process.env.DB_PORT) || 3306,
      dialect:        'mysql',
      logging,
      pool,
      dialectOptions: { connectTimeout: 10000, ...sslOptions },
    }
  );

  logger.info('database.init', {
    mode: 'env_vars',
    env:  ENV,
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    db:   process.env.DB_NAME,
  });
}

// Fire-and-forget : ne bloque pas le démarrage du serveur.

sequelize.authenticate()
  .then(() => logger.info('database.connected'))
  .catch((err) => logger.error('database.connection.failed', { error: err.message }));

module.exports = sequelize;