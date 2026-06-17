'use strict';


const { AsyncLocalStorage } = require('async_hooks');

// AsyncLocalStorage permet de propager le requestId généré par
// requestId.middleware.js à travers toute la chaîne async d'une requête
// (controller → service → logger) sans le passer manuellement à chaque appel.
// Usage dans requestId.middleware.js :
//   const { requestContext } = require('../utils/logger');
//   app.use((req, _res, next) => {
//     requestContext.run({ requestId: req.id }, next);
//   });
// Résultat : chaque log émis pendant le traitement d'une requête contient
// automatiquement le requestId dans le champ `context.requestId`.

const requestContext = new AsyncLocalStorage();


const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

// En production : debug ignoré — seuls info, warn, error sont émis.
// En développement : tous les niveaux sont visibles.
const MIN_LEVEL = process.env.NODE_ENV === 'production' ? 'info' : 'debug';

const shouldLog = (level) =>
  (LEVELS[level] ?? 0) >= (LEVELS[MIN_LEVEL] ?? 0);

// Protège contre les objets non-sérialisables (références circulaires, BigInt…)

const safeMeta = (meta) => {
  if (!meta || typeof meta !== 'object') return {};
  try {
    JSON.stringify(meta);
    return meta;
  } catch (_err) {
    return { note: 'unserializable metadata' };
  }
};

// Les champs du logger (level, message, timestamp) sont protégés dans leur
// propre espace — meta ne peut pas les écraser.

const format = (level, message, meta) => {
  const safe       = safeMeta(meta);
  const store      = requestContext.getStore();
  const requestId  = store?.requestId;

  // Fusion du contexte : requestId en premier pour visibilité dans les logs
  const context = {
    ...(requestId ? { requestId } : {}),
    ...safe,
  };

  const hasContext = Object.keys(context).length > 0;

  return {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(hasContext ? { context } : {}),
  };
};


const log = (level, message, meta) => {
  if (!shouldLog(level)) return;

  const payload = format(level, message, meta);
  const line    = JSON.stringify(payload);

  if (level === 'error') { console.error(line); return; }
  if (level === 'warn')  { console.warn(line);  return; }
  console.log(line);
};


module.exports = {
  info:  (message, meta) => log('info',  message, meta),
  warn:  (message, meta) => log('warn',  message, meta),
  error: (message, meta) => log('error', message, meta),
  debug: (message, meta) => log('debug', message, meta),

  // Exporté pour être utilisé dans requestId.middleware.js
  requestContext,
};