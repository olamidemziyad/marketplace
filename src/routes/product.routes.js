'use strict';


const express               = require('express');
const router                = express.Router();
const rateLimit             = require('express-rate-limit');
const productController     = require('../controllers/product.controller');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const productImageRoutes    = require('./productImage.routes');
const productVariantRoutes  = require('./productVariant.routes');
const {
  productIdValidation,
  listProductsValidation,
  myProductsValidation,
  createProductValidation,
  updateProductValidation,
  updateStockValidation,
} = require('../validators/product.validator');


const publicReadLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de requêtes, réessayez dans une minute.' },
});

const sellerMutationLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             20,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de modifications, réessayez dans une minute.' },
});

const createProductLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de créations de produits, réessayez dans une minute.' },
});


router.get('/', publicReadLimiter, listProductsValidation, productController.getProducts);

// Express résout les routes dans l'ordre de déclaration :
// si /:id est déclaré avant /me/products, Express matche GET /me/products
// comme /:id avec id="me" → validator UUID retourne 400 → getMyProducts
// est inaccessible.
// Règle : toutes les routes avec segments STATIQUES (/me/products, /count…)
// doivent être déclarées AVANT les routes avec segments DYNAMIQUES (/:id).

router.get(
  '/me/products',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  myProductsValidation,
  productController.getMyProducts
);

router.post(
  '/',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  createProductLimiter,
  createProductValidation,
  productController.createProduct
);

// Déclarées après /me/products pour éviter le conflit de matching

router.get('/:id',         publicReadLimiter, productIdValidation, productController.getProductById);
router.get('/:id/related', publicReadLimiter, productIdValidation, productController.getRelatedProducts);

// /:id/toggle-status et /:id/stock avant /:id (PATCH) pour éviter l'ambiguïté

router.patch(
  '/:id/toggle-status',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  sellerMutationLimiter,
  productIdValidation,
  productController.toggleProductStatus
);

router.patch(
  '/:id/stock',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  sellerMutationLimiter,
  updateStockValidation,
  productController.updateStock
);

router.patch(
  '/:id',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  sellerMutationLimiter,
  updateProductValidation,
  productController.updateProduct
);

router.delete(
  '/:id',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  sellerMutationLimiter,
  productIdValidation,
  productController.deleteProduct
);


router.use('/:productId/images',   productImageRoutes);
router.use('/:productId/variants', productVariantRoutes);

module.exports = router;