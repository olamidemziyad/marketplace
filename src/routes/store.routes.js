'use strict';

const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const authMiddleware = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const { validateUpsertStore } = require('../validators/Store.validator');
const { getMyStore, upsertMyStore, getStoreBySlug } = require('../controllers/store.controller');


const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 60,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const mutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
  standardHeaders: true,
  legacyHeaders: false,
});


// Public : consultation d'une boutique par son slug
router.get('/slug/:slug', publicLimiter, getStoreBySlug);

// Seller : lecture de sa propre boutique
router.get(
  '/me',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  getMyStore
);

// Seller : création ou mise à jour de sa boutique (PATCH = modification partielle)
router.patch(
  '/me',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  mutationLimiter,
  validateUpsertStore,
  upsertMyStore
);

module.exports = router;