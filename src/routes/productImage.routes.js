'use strict';

const express      = require('express');
const router       = express.Router({ mergeParams: true });
const rateLimit    = require('express-rate-limit');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const { uploadProductImage } = require('../config/cloudinary.config');
const {
  uploadProductImages,
  getProductImages,
  setPrimaryImage,
  reorderImages,
  deleteProductImage,
  deleteAllProductImages,
} = require('../controllers/productImage.controller');
const {
  validateGetImages,
  validateUpload,
  validateSetPrimary,
  validateReorder,
  validateDeleteImage,
  validateDeleteAll,
} = require('../validators/productImage.validator');

// mergeParams: true (déclaré sur le router) → accès à :productId depuis
// la route parent (product.routes.js → router.use('/:productId/images', ...))


// Rate limiters

// Upload : très strict — chaque upload appelle Cloudinary (coût externe)
const uploadLimiter = rateLimit({
  windowMs:        60 * 1000, // 1 minute
  max:             10,        // 10 uploads/min max par IP
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: "Trop d'uploads, réessayez dans une minute.",
  },
});

// Mutations légères (set-primary, reorder, delete)
const mutationLimiter = rateLimit({
  windowMs:        60 * 1000, // 1 minute
  max:             30,        // 30 mutations/min
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de modifications, réessayez dans une minute.',
  },
});


// Route publique

// Récupérer toutes les images d'un produit
router.get(
  '/',
  validateGetImages,
  getProductImages
);


// Routes seller / admin

// Uploader une ou plusieurs images (max 5 par upload, 10 au total)
router.post(
  '/',
  authMiddleware,
  authorize('seller', 'admin'),
  uploadLimiter,
  validateUpload,                        // valide :productId avant multer
  uploadProductImage.array('images', 5), // multer/cloudinary
  uploadProductImages
);

router.patch(
  '/:imageId/set-primary',
  authMiddleware,
  authorize('seller', 'admin'),
  mutationLimiter,
  validateSetPrimary,
  setPrimaryImage
);

// IMPORTANT : /reorder doit être déclaré AVANT /:imageId
// sinon Express matche "reorder" comme un :imageId UUID → 400
router.patch(
  '/reorder',
  authMiddleware,
  authorize('seller', 'admin'),
  mutationLimiter,
  validateReorder,
  reorderImages
);

// Supprimer une image spécifique
router.delete(
  '/:imageId',
  authMiddleware,
  authorize('seller', 'admin'),
  mutationLimiter,
  validateDeleteImage,
  deleteProductImage
);

// Supprimer toutes les images d'un produit
router.delete(
  '/',
  authMiddleware,
  authorize('seller', 'admin'),
  mutationLimiter,
  validateDeleteAll,
  deleteAllProductImages
);


module.exports = router;