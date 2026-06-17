'use strict';

const apiResponse = require('../utils/apiResponse');
const logger      = require('../utils/logger');

// sans cette normalisation. On les convertit en codes HTTP sémantiques
// avec des messages contrôlés (jamais le message Sequelize brut au client).

const normalizeSequelizeError = (err) => {
  switch (err.name) {
    case 'SequelizeUniqueConstraintError':
      return {
        status:  409,
        message: 'Une ressource avec ces données existe déjà.',
        code:    'DUPLICATE_ENTRY',
      };

    case 'SequelizeValidationError':
      return {
        status:  422,
        message: 'Données invalides.',
        code:    'VALIDATION_ERROR',
        // Les champs en erreur sont sûrs à exposer (noms de colonnes Sequelize)
        fields:  err.errors?.map((e) => ({ field: e.path, message: e.message })),
      };

    case 'SequelizeForeignKeyConstraintError':
      return {
        status:  409,
        message: 'Opération impossible : ressource liée inexistante ou encore référencée.',
        code:    'FOREIGN_KEY_CONSTRAINT',
      };

    case 'SequelizeConnectionError':
    case 'SequelizeConnectionRefusedError':
    case 'SequelizeConnectionTimedOutError':
      return {
        status:  503,
        message: 'Service temporairement indisponible.',
        code:    'DB_CONNECTION_ERROR',
      };

    default:
      return null; // pas une erreur Sequelize connue
  }
};


const notFoundHandler = (req, res) => {
  // En prod, l'URL peut contenir des tokens sensibles
  // (ex: /api/auth/verify-email?token=abc123) — on masque
  const routeInfo = process.env.NODE_ENV !== 'production'
    ? `${req.method} ${req.originalUrl}`
    : req.method;

  logger.warn('server.route_not_found', {
    method: req.method,
    url:    process.env.NODE_ENV !== 'production' ? req.originalUrl : undefined,
  });

  // x-request-id (posé par requestId.middleware.js). Le doubler dans
  // le body expose de la traçabilité interne sans valeur pour le client.
  return apiResponse.error(res, `Route introuvable : ${routeInfo}`, 404);
};

// Middleware d'erreur global Express — les 4 paramètres sont obligatoires
// pour qu'Express reconnaisse ce middleware comme gestionnaire d'erreurs.
// `_next` est prefixé _ car jamais appelé (convention ESLint no-unused-vars).

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  const sequelizeNormalized = normalizeSequelizeError(err);

  if (sequelizeNormalized) {
    const { status, message, code, fields } = sequelizeNormalized;

    logger.warn('server.sequelize_error', {
      method:    req.method,
      url:       process.env.NODE_ENV !== 'production' ? req.originalUrl : undefined,
      errorName: err.name,
      status,
    });

    return apiResponse.error(
      res,
      message,
      status,
      // Les champs de validation sont utiles au client ; les autres details sont omis
      fields ? { errorCode: code, fields } : { errorCode: code },
    );
  }

  // Erreur standard (createError ou Error native)
  const status = err.statusCode || 500;

  logger.error('server.unhandled_error', {
    method: req.method,
    // URL masquée en production
    url:    process.env.NODE_ENV !== 'production' ? req.originalUrl : undefined,
    status,
    error:  err.message,
    stack:  process.env.NODE_ENV !== 'production' ? err.stack : undefined,
  });

  // Les erreurs métier (statusCode < 500) ont un message contrôlé via createError.
  // Les erreurs inattendues (500+) reçoivent un message générique :
  // on ne doit jamais exposer une stack trace ou un message d'erreur interne au client.
  const message = status < 500
    ? err.message
    : 'Une erreur interne est survenue';

  return apiResponse.error(
    res,
    message,
    status,
    err.errorCode ? { errorCode: err.errorCode } : null,
  );
};


module.exports = {
  notFoundHandler,
  errorHandler,
};