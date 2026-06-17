'use strict';


const express               = require('express');
const router                = express.Router();
const rateLimit             = require('express-rate-limit');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const {
  getMyCommissions,
  getCommissionStats,
  getCommissionDetails,
  getAllCommissions,
} = require('../controllers/commission.controller');
const {
  validateCommissionId,
  validateGetMyCommissions,
  validateGetAllCommissions,
} = require('../validators/commission.validator');


const readLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
});


// Déclarées AVANT les routes seller pour éviter les conflits de matching
// /admin ne doit pas être capturé par /me/:commissionId

router.get(
  '/admin',
  authMiddleware,
  authorize('admin'),
  readLimiter,
  validateGetAllCommissions,
  getAllCommissions
);

router.get(
  '/admin/:commissionId',
  authMiddleware,
  authorize('admin'),
  readLimiter,
  validateCommissionId,
  getCommissionDetails
);



router.get(
  '/me/stats',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  readLimiter,
  getCommissionStats
);

router.get(
  '/me',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  readLimiter,
  validateGetMyCommissions,
  getMyCommissions
);

router.get(
  '/me/:commissionId',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  readLimiter,
  validateCommissionId,
  getCommissionDetails
);

module.exports = router;