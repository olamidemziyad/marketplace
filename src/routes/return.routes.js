'use strict';

const express    = require('express');
const router     = express.Router();
const rateLimit  = require('express-rate-limit');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const {
  createReturnRequest,
  getMyReturns,
  getSellerReturns,
  getAdminReturns,
  getReturnById,
  reviewReturn,
  resolveReturn,
} = require('../controllers/return.controller');
const {
  validateCreateReturn,
  validateReviewReturn,
  validateResolveReturn,
  validateListReturnsQuery,
} = require('../validators/return.validator');


const createReturnLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      10,
  message:  { message: 'Trop de demandes de retour, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

const reviewReturnLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      30,
  message:  { message: 'Trop de requêtes, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});


router.post(
  '/',
  createReturnLimiter,
  authMiddleware,
  authorize('buyer'),
  validateCreateReturn,
  createReturnRequest
);

router.get(
  '/me',
  authMiddleware,
  authorize('buyer'),
  validateListReturnsQuery,
  getMyReturns
);

router.get(
  '/seller',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  validateListReturnsQuery,
  getSellerReturns
);

router.get(
  '/admin/all',
  authMiddleware,
  authorize('admin'),
  validateListReturnsQuery,
  getAdminReturns
);

router.get(
  '/:returnId',
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  getReturnById
);

router.patch(
  '/:returnId/review',
  reviewReturnLimiter,
  authMiddleware,
  authorize('seller', 'admin'),
  validateReviewReturn,
  reviewReturn
);

router.patch(
  '/:returnId/resolve',
  reviewReturnLimiter,
  authMiddleware,
  authorize('seller', 'admin'),
  validateResolveReturn,
  resolveReturn
);

module.exports = router;