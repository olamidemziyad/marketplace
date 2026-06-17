'use strict';

// Fichier requis par tests/unit/rate-limit.test.js
// Centralise la factory express-rate-limit pour les tests et la réutilisation

const rateLimit = require('express-rate-limit');

/**
 * Factory rate limiter réutilisable.
 * Utilisée directement dans les routes ET dans les tests unitaires.
 *
 * @param {object} options
 * @param {number} options.windowMs   - Fenêtre de temps en ms
 * @param {number} options.max        - Nombre max de requêtes par fenêtre
 * @param {string} [options.message]  - Message d'erreur (optionnel)
 * @returns {import('express').RequestHandler}
 */
const createRateLimiter = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000,
    max      = 100,
    message  = 'Trop de requêtes, veuillez réessayer plus tard.',
    ...rest
  } = options;

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders:   false,
    message: typeof message === 'string'
      ? { success: false, message }
      : message,
    ...rest,
  });
};

module.exports = { createRateLimiter };