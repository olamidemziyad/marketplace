'use strict';


const express    = require('express');
const rateLimit  = require('express-rate-limit');
const router     = express.Router();

const {
  createCategory,
  getAllCategories,
  getCategoryTree,
  getCategoryById,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
} = require('../controllers/category.controller');

const categoryValidator = require('../validators/category.validator');
const authMiddleware    = require('../middlewares/auth.middleware');
const authorize         = require('../middlewares/authorize');


const createLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de créations. Réessayez dans 15 minutes.' },
});

const updateLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             30,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de mises à jour. Réessayez dans 15 minutes.' },
});

const deleteLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de suppressions. Réessayez dans 15 minutes.' },
});


router.get('/',            categoryValidator.validateGetAll,    getAllCategories);
router.get('/tree',        getCategoryTree);
router.get('/slug/:slug',  categoryValidator.validateGetBySlug, getCategoryBySlug);
router.get('/:id',         categoryValidator.validateGetById,   getCategoryById);


router.post(
  '/',
  createLimiter,
  authMiddleware,
  authorize('admin'),
  categoryValidator.validateCreate,
  createCategory,
);

router.patch(
  '/:id',
  updateLimiter,
  authMiddleware,
  authorize('admin'),
  categoryValidator.validateUpdate,
  updateCategory,
);

router.delete(
  '/:id',
  deleteLimiter,
  authMiddleware,
  authorize('admin'),
  categoryValidator.validateDelete,
  deleteCategory,
);

module.exports = router;