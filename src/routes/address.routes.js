'use strict';

const express   = require('express');
const rateLimit = require('express-rate-limit');
const router    = express.Router();

const addressController = require('../controllers/address.controller');
const authMiddleware    = require('../middlewares/auth.middleware');
const {
  validateCreate,
  validateUpdate,
  validateId,
} = require('../validators/address.validator');


const mutationLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 min
  max:              20,
  standardHeaders:  true,
  legacyHeaders:    false,
  message: { success: false, message: 'Trop de requêtes. Réessayez dans 15 minutes.' },
});


/**
 * @route   GET /api/v1/addresses
 * @desc    Toutes les adresses de l'utilisateur connecté
 * @access  Private
 */
router.get(
  '/',
  authMiddleware,
  addressController.getUserAddresses
);

/**
 * @route   GET /api/v1/addresses/:id
 * @desc    Récupérer une adresse spécifique
 * @access  Private
 */
router.get(
  '/:id',
  authMiddleware,
  validateId,
  addressController.getAddressById
);


/**
 * @route   POST /api/v1/addresses
 * @access  Private
 */
router.post(
  '/',
  mutationLimiter,
  authMiddleware,
  validateCreate,
  addressController.createAddress
);

/**
 * @route   PATCH /api/v1/addresses/:id
 * @desc    Mettre à jour partiellement une adresse
 * @access  Private
 */
router.patch(
  '/:id',
  mutationLimiter,
  authMiddleware,
  validateUpdate,
  addressController.updateAddress
);

/**
 * @route   PATCH /api/v1/addresses/:id/set-default
 * @desc    Définir une adresse comme adresse par défaut
 * @access  Private
 */
router.patch(
  '/:id/set-default',
  mutationLimiter,
  authMiddleware,
  validateId,
  addressController.setDefaultAddress
);

/**
 * @route   DELETE /api/v1/addresses/:id
 * @desc    Supprimer une adresse (soft delete)
 * @access  Private
 */
router.delete(
  '/:id',
  mutationLimiter,
  authMiddleware,
  validateId,
  addressController.deleteAddress
);

module.exports = router;