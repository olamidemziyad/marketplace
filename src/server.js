'use strict';


// env.js DOIT être chargé en premier — valide les variables requises
// avant que tout autre module ne lise process.env
require('dotenv').config();
require('./config/env');

const app    = require('./app');
const db     = require('./models');
const logger = require('./utils/logger');

// Avant : en production sans PORT défini → undefined → app.listen(undefined) → port aléatoire
const PORT = Number(process.env.PORT) || 5000;


let server;

const start = async () => {
  try {
    // Vérifie la connexion DB avant d'accepter du trafic
    await db.sequelize.authenticate();
    logger.info('server.db.connected');

    // sync() crée les tables manquantes mais ne modifie pas les colonnes existantes.
    // Ne jamais utiliser { alter: true } ou { force: true } en dehors des tests :
    // utiliser les migrations Sequelize CLI à la place.
    if (process.env.NODE_ENV === 'development') {
      await db.sequelize.sync();
      logger.info('server.db.synced');
    }

    server = app.listen(PORT, () => {
      const mode = process.env.NODE_ENV === 'production' ? 'PRODUCTION' : 'DEVELOPMENT';
      logger.info('server.started', { mode, port: PORT });
    });

    // et SIGINT (Ctrl+C en dev)
    const shutdown = async (signal) => {
      logger.info('server.shutdown.initiated', { signal });

      server.close(async () => {
        try {
          // 2. Fermer le pool de connexions Sequelize proprement
          await db.sequelize.close();
          logger.info('server.shutdown.db.closed');

          logger.info('server.shutdown.complete');
          process.exit(0);
        } catch (err) {
          logger.error('server.shutdown.db.close_failed', { error: err.message });
          process.exit(1);
        }
      });

      // Forcer la fermeture après 10s si les connexions en cours ne se terminent pas
      setTimeout(() => {
        logger.error('server.shutdown.forced', { reason: 'timeout 10s' });
        process.exit(1);
      }, 10_000).unref(); // .unref() : ne bloque pas le process si tout se termine avant
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT',  () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('server.start.failed', { error: error.message });
    process.exit(1);
  }
};

// Filet de sécurité final — ne devrait jamais être atteint si le code est correct

process.on('unhandledRejection', (reason) => {
  logger.error('server.unhandled_rejection', {
    error: reason instanceof Error ? reason.message : String(reason),
  });
  // Ne pas process.exit() ici — laisser le process continuer
});

process.on('uncaughtException', (err) => {
  logger.error('server.uncaught_exception', { error: err.message, stack: err.stack });
  // uncaughtException laisse le process dans un état instable → exit obligatoire
  process.exit(1);
});

start();