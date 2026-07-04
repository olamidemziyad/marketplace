'use strict';


const express    = require('express');
const cors       = require('cors');
const morgan     = require('morgan');
const path       = require('path');
const rateLimit  = require('express-rate-limit');

const { corsOptions }                    = require('./config/env');
const requestId                          = require('./middlewares/requestId.middleware');
const { notFoundHandler, errorHandler }  = require('./middlewares/error.middleware');
const mountRoutes                        = require('./routes');
const logger                             = require('./utils/logger');
const { startAbandonCartCron }           = require('./cron/abandonCart');

const app = express();
 
// Appliqué avant tout — protège même les routes non montées//

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      300,
  standardHeaders: true,   // expose RateLimit-* headers (RFC 6585)
  legacyHeaders:   false,
  handler: (_req, res) => {
    // Réponse cohérente avec apiResponse.error
    res.status(429).json({
      success:   false,
      errorCode: 'RATE_LIMIT_EXCEEDED',
      message:   'Trop de requêtes. Veuillez réessayer plus tard.',
    });
  },
});


app.use(cors(corsOptions));
app.use(requestId);          // doit être avant morgan pour avoir req.requestId

// (ex: /api/auth/verify-email?token=abc123)
app.use(
  morgan((tokens, req, res) => {
    const isProduction = process.env.NODE_ENV === 'production';
    return JSON.stringify({
      type:           'http_access',
      requestId:      req.requestId,
      method:         tokens.method(req, res),
      url:            isProduction
        ? req.path
        : tokens.url(req, res),
      status:         Number(tokens.status(req, res)),
      responseTimeMs: Number(tokens['response-time'](req, res)),
      userAgent:      tokens['user-agent'](req, res),
      remoteAddr:     tokens['remote-addr'](req, res),
    });
  })
);

app.use(globalLimiter);

//  Body parsers
// IMPORTANT : express.raw() DOIT être avant express.json() pour la route webhook
// PawaPay a besoin du body brut pour la vérification HMAC de signature

app.use('/api/webhooks/pawapay', express.raw({ type: 'application/json' }));

// Retourne un 413 structuré via errorHandler si dépassé
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

//  Fichiers statiques (dev / disk mode uniquement) 
// En production avec Cloudinary, ce bloc est ignoré

if (!process.env.CLOUDINARY_CLOUD_NAME) {
  const uploadsPath = path.join(process.cwd(), 'uploads');
  app.use('/uploads', express.static(uploadsPath));
  logger.info('app.static.uploads.enabled', { path: uploadsPath });
}

//  Route de santé (test)

app.get('/', (req, res) => {
  logger.debug('app.health_check', { requestId: req.requestId });
  res.json({ success: true, message: 'API is running' });
});

//  Routes métier 

mountRoutes(app);

//  Cron jobs 
// Démarré après mountRoutes pour que les modèles soient chargés

startAbandonCartCron();

//  Gestionnaires d'erreurs (toujours en dernier)

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;