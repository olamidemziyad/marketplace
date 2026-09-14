'use strict';

const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const authMiddleware = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const sellerController = require('../controllers/seller.controller');
const { validateUpdateKyc } = require('../validators/seller.validator');
const { uploadKycDocument } = require('../config/cloudinary.config');


const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 60,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const mutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
  standardHeaders: true,
  legacyHeaders: false,
});


// Dashboard vendeur
router.get(
  '/dashboard',
  generalLimiter,
  authMiddleware,
  authorize('seller'),
  // A retirer si on veut que les vendeurs pending puissent accéder à leur dashboard pour voir l'état de leur KYC
  /*requireApprovedSeller,*/
  sellerController.getDashboard
);

// KYC : soumission des documents d'identité
// Note : pas de requireApprovedSeller — un vendeur pending doit pouvoir soumettre son KYC
router.patch(
  '/me/kyc',
  authMiddleware,
  authorize('seller'),
  mutationLimiter,
  uploadKycDocument.single('cniDocument'),
  validateUpdateKyc(),
  sellerController.updateKyc
);

module.exports = router;