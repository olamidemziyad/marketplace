'use strict';

const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const authMiddleware = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const { getSellerPayoutPreview, requestSellerPayout } = require('../controllers/payout.controller');
const { validatePayoutRequest } = require('../validators/payout.validator');

const payoutRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      5,
  message:  { message: 'Trop de demandes de payout, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

const payoutPreviewLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max:      30,
  message:  { message: 'Trop de requêtes, réessayez dans 5 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

router.get(
  '/me/preview',
  payoutPreviewLimiter,
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  getSellerPayoutPreview
);

router.post(
  '/me/request',
  payoutRequestLimiter,
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  validatePayoutRequest,
  requestSellerPayout
);

module.exports = router;