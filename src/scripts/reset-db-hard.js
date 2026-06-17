'use strict';

require('dotenv').config();
const db = require('../models');
const logger = require('../utils/logger');

/**
 * Script de réinitialisation radicale (Hard Reset).
 * Supprime TOUTES les tables de la base de données, y compris l'historique des migrations.
 */
async function resetHard() {
  try {
    logger.info('DATABASE_RESET_HARD: Starting force reset...');

    // 1. Désactiver les clés étrangères au niveau de la session
    await db.sequelize.query('SET FOREIGN_KEY_CHECKS = 0');

    // 2. Récupérer toutes les tables de la base de données
    const [tables] = await db.sequelize.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);

    if (tableNames.length > 0) {
      logger.info(`DATABASE_RESET_HARD: Dropping ${tableNames.length} tables...`);
      
      // 3. Drop chaque table
      for (const tableName of tableNames) {
        await db.sequelize.query(`DROP TABLE IF EXISTS \`${tableName}\``);
        logger.debug(`Dropped table: ${tableName}`);
      }
    } else {
      logger.info('DATABASE_RESET_HARD: No tables found to drop.');
    }

    // 4. Réactiver les clés étrangères
    await db.sequelize.query('SET FOREIGN_KEY_CHECKS = 1');

    logger.info('DATABASE_RESET_HARD: Success! Database is now empty.');
    process.exit(0);
  } catch (error) {
    logger.error('DATABASE_RESET_HARD: Failed', { error: error.message });
    process.exit(1);
  }
}

resetHard();
