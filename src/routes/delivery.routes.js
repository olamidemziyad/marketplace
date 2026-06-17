'use strict';


const express   = require('express');
const router    = express.Router();
const rateLimit = require('express-rate-limit');

const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');

const {
  listMyDeliveries,
  listAllDeliveries,
  getDeliveryById,
  getDeliveryByOrder,
  upsertDeliveryForOrder,
  updateDeliveryStatus,
  confirmDeliveryReceived,
  reportDeliveryIssue,
} = require('../controllers/delivery.controller');

const {
  validateUpsertDelivery,
  validateUpdateDeliveryStatus,
  validateReportIssue,
  validateListDeliveriesQuery,
  validateDeliveryIdParam,
  validateOrderIdParam,
} = require('../validators/delivery.validator');


const upsertDeliveryLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             30,
  message:         { message: 'Trop de requêtes, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

const updateStatusLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             60,
  message:         { message: 'Trop de mises à jour de statut, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

const confirmReceivedLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             10,
  message:         { message: 'Trop de confirmations, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

const reportIssueLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             20,
  message:         { message: 'Trop de signalements, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});


// GET /admin — Liste toutes les livraisons (admin uniquement)
router.get(
  '/admin',
  authMiddleware,
  authorize('admin'),
  validateListDeliveriesQuery,
  listAllDeliveries
);

// GET /me — Liste les livraisons de l'acteur connecté (buyer, seller, admin)
router.get(
  '/me',
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  validateListDeliveriesQuery,
  listMyDeliveries
);

// GET /order/:orderId — Récupère la livraison associée à une commande
router.get(
  '/order/:orderId',
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  validateOrderIdParam,
  getDeliveryByOrder
);

// PUT /order/:orderId — Crée ou met à jour la livraison d'une commande (upsert).
// PUT est utilisé ici pour l'upsert : une commande ne peut avoir qu'une seule
// livraison (contrainte unique sur orderId). Ce n'est pas un full-replace REST
// strict — les champs non fournis conservent leur valeur existante.
router.put(
  '/order/:orderId',
  upsertDeliveryLimiter,
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  validateUpsertDelivery,
  upsertDeliveryForOrder
);

// PATCH /:deliveryId/status — Met à jour le statut d'une livraison
router.patch(
  '/:deliveryId/status',
  updateStatusLimiter,
  authMiddleware,
  authorize('seller', 'admin'),
  validateUpdateDeliveryStatus,
  updateDeliveryStatus
);

// PATCH /:deliveryId/confirm-received — L'acheteur confirme la réception
router.patch(
  '/:deliveryId/confirm-received',
  confirmReceivedLimiter,
  authMiddleware,
  authorize('buyer'),
  validateDeliveryIdParam,
  confirmDeliveryReceived
);

// POST /:deliveryId/issues — Signale un problème de livraison
router.post(
  '/:deliveryId/issues',
  reportIssueLimiter,
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  validateReportIssue,
  reportDeliveryIssue
);

// GET /:deliveryId — Récupère une livraison par son ID
// ⚠️  Placée en dernier pour éviter les conflits avec /me, /admin, /order/:orderId
router.get(
  '/:deliveryId',
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  validateDeliveryIdParam,
  getDeliveryById
);

module.exports = router;