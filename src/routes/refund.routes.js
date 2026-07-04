'use strict';

const express = require('express');
const router  = express.Router();
const rateLimit = require('express-rate-limit');
const authMiddleware = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/authorize');
const { createRefund, listAllRefunds } = require('../controllers/refund.controller');
const { validateCreateRefund, validateListRefunds } = require('../validators/refund.validator');

const refundLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      10,
  message:  { message: 'Trop de demandes de remboursement, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders:   false,
});

router.get(
  '/',
  authMiddleware,
  authorize('admin'),
  validateListRefunds,
  listAllRefunds
);

router.post(
  '/',
  refundLimiter,
  authMiddleware,
  authorize('admin'),
  validateCreateRefund,
  createRefund
);

module.exports = router;