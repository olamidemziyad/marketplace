'use strict';


const logger = require('../utils/logger');


const parseCsv = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);


const isProduction  = process.env.NODE_ENV === 'production';
const isTest        = process.env.NODE_ENV === 'test';


/**
 * token.js lève une Error au require() si manquant — mieux vaut le détecter
 * ici, au démarrage, avec un message clair listant toutes les variables manquantes
 * plutôt qu'une erreur tardive et contextuelle lors du premier appel auth.
 */
const requiredInAllEnv = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
];

/**
 * Sans eux, le serveur démarre mais plante au premier appel de paiement/mail/upload.
 * DATABASE_URL exclut les variables DB individuelles (providers cloud).
 *
 * locales et les liens dans les emails. Absent → tous les liens pointent
 * vers http://localhost:5000 en production.
 */
const requiredInProduction = [
  // Base de données (sauf si DATABASE_URL est défini)
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  // Application
  'APP_URL',
  'PAWAPAY_API_TOKEN',   // paiements
  'MAIL_HOST',           // emails
  'MAIL_USER',           // emails
  'MAIL_PASSWORD',       // emails
];

/**
 * Variables qui ne doivent pas contenir un placeholder en production.
 * Inchangé sauf mise en cohérence avec requiredInProduction.
 */
const placeholderPrefix = 'CHANGE_ME_';
const shouldRejectPlaceholderInProduction = [
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'DB_PASSWORD',
  'PAWAPAY_API_TOKEN',
  'MAIL_PASSWORD',
  'CLOUDINARY_API_SECRET',
];


const missing = [];

// Vérification dans tous les environnements (sauf test)
if (!isTest) {
  for (const key of requiredInAllEnv) {
    if (!process.env[key]) missing.push(key);
  }
}

// Vérifications supplémentaires en production uniquement
if (isProduction) {
  for (const key of requiredInProduction) {
    // Les variables DB individuelles sont optionnelles si DATABASE_URL est défini
    const isDbVar = ['DB_HOST', 'DB_NAME', 'DB_USER'].includes(key);
    if (isDbVar && process.env.DATABASE_URL) continue;

    if (!process.env[key]) missing.push(key);
  }

  for (const key of shouldRejectPlaceholderInProduction) {
    const value = String(process.env[key] || '').trim();
    if (value.startsWith(placeholderPrefix)) {
      missing.push(`${key} (valeur placeholder non remplacée)`);
    }
  }
}

if (missing.length > 0) {
  const message = `[env] Variables manquantes ou invalides : ${missing.join(', ')}`;
  if (isProduction) {
    // En production : crash immédiat — ne pas démarrer avec une config incomplète
    throw new Error(message);
  }
  logger.warn('env.missing_variables', { variables: missing });
}


const defaultDevOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

// Support des deux formes : FRONTEND_URLS (CSV) et FRONTEND_URL (legacy)
const configuredOrigins = parseCsv(process.env.FRONTEND_URLS);
if (process.env.FRONTEND_URL) configuredOrigins.push(process.env.FRONTEND_URL.trim());

if (isProduction && configuredOrigins.length === 0) {
  logger.warn('env.cors.no_frontend_urls', {
    message: 'FRONTEND_URLS non défini. En production, CORS bloquera toutes les requêtes browser.',
  });
}

if (isProduction && configuredOrigins.some((origin) => /localhost|127\.0\.0\.1/i.test(origin))) {
  throw new Error('[env] FRONTEND_URLS ne doit pas contenir d\'origines localhost en production');
}

const allowedOrigins = Array.from(
  new Set(
    configuredOrigins
      .filter(Boolean)
      .concat(!isProduction ? defaultDevOrigins : [])
  )
);

const corsOptions = {
  origin(origin, callback) {
    // Requêtes sans origin (Postman, curl, server-to-server) → autorisées
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`CORS: Origin non autorisée — ${origin}`));
  },
  credentials: true,
};


module.exports = {
  isProduction,
  isTest,
  allowedOrigins,
  corsOptions,
};