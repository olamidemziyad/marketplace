'use strict';

const express            = require('express');
const rateLimit          = require('express-rate-limit');
const router             = express.Router();
const { handlePawapayWebhook } = require('../controllers/webhook.controller');
const { ipKeyGenerator } = require('../utils/ipKeyGenerator');

/**
 * Routes webhooks — PAS d'authentification JWT.
 * Ces routes sont appelées par PawaPay uniquement.
 * Sécurisées par vérification de signature HMAC (PAWAPAY_WEBHOOK_SECRET).
 *
 * Le rate-limit est maintenu en complément de la signature HMAC :
 * il protège au niveau infrastructure (DDoS, flood) avant même
 * que la vérification de signature soit exécutée.
 */


const webhookLimiter = rateLimit({
  windowMs:        60 * 1000, // 1 minute
  max:             60,        // PawaPay envoie rarement plus de 1 webhook/sec en pratique
  standardHeaders: true,
  legacyHeaders:   false,
  keyGenerator:    ipKeyGenerator,
  message:         { success: false, message: 'Too many requests' },
});


router.post('/pawapay', webhookLimiter, handlePawapayWebhook);

module.exports = router;