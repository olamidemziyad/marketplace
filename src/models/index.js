'use strict';

const fs        = require('fs');
const path      = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const logger    = require('../utils/logger');

const db = {};

// Charge uniquement les fichiers .js du dossier models (hors index.js)
fs.readdirSync(__dirname)
  .filter((file) => file !== 'index.js' && file.endsWith('.js'))
  .forEach((file) => {
    try {
      const model = require(path.join(__dirname, file))(sequelize, DataTypes);
      db[model.name] = model;
    } catch (err) {
      logger.error('models.load.failed', { file, error: err.message });
      throw err; // Re-throw : un modèle cassé doit empêcher le démarrage
    }
  });

// Associations
Object.values(db).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(db);
  }
});

logger.info('models.loaded', { count: Object.keys(db).length, models: Object.keys(db) });

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;