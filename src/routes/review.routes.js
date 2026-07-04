'use strict';

const express      = require('express');
const router       = express.Router();
const rateLimit    = require('express-rate-limit');
const authMiddleware = require('../middlewares/auth.middleware');
const authorize    = require('../middlewares/authorize');
const { validateWithJoi } = require('../validators/common');
const validator    = require('../validators/review.validator');
const {
  listProductReviews,
  upsertReview,
  listMyReviews,
  deleteReview,
  moderateReview,
} = require('../controllers/review.controller');

/* ------------------------------------------------------------------ */
/* Rate limiters                                                        */
/* ------------------------------------------------------------------ */

/** Création / mise à jour d'un avis : 10 req / 15 min par IP */
const upsertLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      10,
  message:  { message: 'Trop de tentatives, veuillez réessayer plus tard.' },
});

/** Suppression : 20 req / 15 min par IP */
const deleteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      20,
  message:  { message: 'Trop de tentatives, veuillez réessayer plus tard.' },
});

/** Modération admin : 50 req / 15 min par IP */
const moderateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      50,
  message:  { message: 'Trop de tentatives, veuillez réessayer plus tard.' },
});

/* ------------------------------------------------------------------ */
/* Routes                                                               */
/* ------------------------------------------------------------------ */

/**
 * GET /reviews/product/:productId
 * Public — lecture des avis d'un produit
 */
router.get(
  '/product/:productId',
  validateWithJoi(validator.listProductReviews),
  listProductReviews
);

/**
 * GET /reviews/me
 * Buyer authentifie - historique de ses avis publies
 */
router.get(
  '/me',
  authMiddleware,
  authorize('buyer'),
  validateWithJoi(validator.listMyReviews),
  listMyReviews
);

/**
 * POST /reviews
 * Buyer authentifié — création d'un avis (ou mise à jour si déjà existant)
 */
router.post(
  '/',
  upsertLimiter,
  authMiddleware,
  authorize('buyer'),
  validateWithJoi(validator.upsertReview),
  upsertReview
);

/**
 * PATCH /reviews/:reviewId
 * Buyer authentifié — modification partielle de son propre avis
 */
router.patch(
  '/:reviewId',
  upsertLimiter,
  authMiddleware,
  authorize('buyer'),
  validateWithJoi(validator.upsertReview),
  upsertReview
);

/**
 * DELETE /reviews/:reviewId
 * Propriétaire de l'avis ou admin
 */
router.delete(
  '/:reviewId',
  deleteLimiter,
  authMiddleware,
  authorize('buyer', 'admin'),
  validateWithJoi(validator.deleteReview),
  deleteReview
);

/**
 * PATCH /reviews/:reviewId/moderate
 * Admin uniquement — modération (masquer / révéler + raison)
 */
router.patch(
  '/:reviewId/moderate',
  moderateLimiter,
  authMiddleware,
  authorize('admin'),
  validateWithJoi(validator.moderateReview),
  moderateReview
);

module.exports = router;
