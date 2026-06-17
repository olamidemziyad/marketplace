'use strict';

const express               = require('express');
const router                = express.Router({ mergeParams: true });
const rateLimit             = require('express-rate-limit');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const {
  listProductVariants,
  createProductVariant,
  updateProductVariant,
  deleteProductVariant,
} = require('../controllers/productVariant.controller');
const {
  validateListVariants,
  validateCreateVariant,
  validateUpdateVariant,
  validateDeleteVariant,
} = require('../validators/productVariant.validator');

// 2. PUT /:variantId → PATCH (modification partielle)
// 4. mergeParams: true (déjà présent) — accès à :productId depuis la route parent


// Rate limiters

// Mutations seller — création, modification, désactivation
const variantMutationLimiter = rateLimit({
  windowMs:        60 * 1000, // 1 minute
  max:             20,        // 20 mutations/min par IP
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de modifications, réessayez dans une minute.',
  },
});


// Route publique

// Lister les variants actifs d'un produit
router.get(
  '/',
  validateListVariants,
  listProductVariants
);


// Routes seller
// Auth + rôle seller + seller approuvé requis

// Créer un variant
router.post(
  '/',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  variantMutationLimiter,
  validateCreateVariant,
  createProductVariant
);

// Le service fait un merge champ par champ ce qui confirme
router.patch(
  '/:variantId',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  variantMutationLimiter,
  validateUpdateVariant,
  updateProductVariant
);

// Désactiver un variant (soft delete)
router.delete(
  '/:variantId',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  variantMutationLimiter,
  validateDeleteVariant,
  deleteProductVariant
);


module.exports = router;