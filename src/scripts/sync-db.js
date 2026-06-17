'use strict';

/**
 * Script de resynchronisation de la base de données : reconstruit toutes les
 * tables depuis les définitions de modèles Sequelize (db.sequelize.sync force).
 * Utilise `alter: false, force: true` pour un reset complet propre.
 */
require('dotenv').config();
const db = require('../models');
const logger = require('../utils/logger');

async function syncDb() {
  try {
    logger.info('DB_SYNC: Starting force sync...');

    // 1. Désactiver les contraintes FK pour permettre de dropper sans ordre
    await db.sequelize.query('SET FOREIGN_KEY_CHECKS = 0');

    // 2. Force-sync : recrée toutes les tables depuis les modèles
    await db.sequelize.sync({ force: true });

    await db.sequelize.query('SET FOREIGN_KEY_CHECKS = 1');

    logger.info('DB_SYNC: ✅ All tables recreated from models successfully.');
    process.exit(0);
  } catch (error) {
    logger.error('DB_SYNC: Failed', { error: error.message, stack: error.stack });
    process.exit(1);
  }
}

syncDb();
