'use strict';

const express    = require('express');
const rateLimit  = require('express-rate-limit');
const router     = express.Router();

const {
  initiatePayment,
  getUserPayments,
  getPaymentById,
  verifyPayment,
  cancelPayment,
  getAllPayments,
} = require('../controllers/payment.controller');

const paymentValidator = require('../validators/payment.validator');
const authMiddleware   = require('../middlewares/auth.middleware');
const authorize        = require('../middlewares/authorize');


const paymentInitiateLimiter = rateLimit({
  windowMs:        15 * 60 * 1000, // 15 min
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de tentatives de paiement. Réessayez dans 15 minutes.',
  },
});

const mutationLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             20,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de requêtes. Réessayez dans 15 minutes.',
  },
});

// router.post('/webhook/pawapay', ...) → supprimée


/**
 * @route   GET /api/v1/payments
 * @desc    Paiements de l'utilisateur connecté
 * @access  Private
 */
router.get(
  '/',
  authMiddleware,
  paymentValidator.validateGetUserPayments,
  getUserPayments
);

/**
 * @route   GET /api/v1/payments/admin/all
 * @desc    Tous les paiements (admin)
 * @access  Private (Admin)
 */
router.get(
  '/admin/all',
  authMiddleware,
  authorize('admin'),
  paymentValidator.validateGetAllPayments,
  getAllPayments
);

/**
 * @route   GET /api/v1/payments/:id
 * @desc    Paiement par ID
 * @access  Private
 */
router.get(
  '/:id',
  authMiddleware,
  paymentValidator.validateId,
  getPaymentById
);

/**
 * @route   GET /api/v1/payments/:id/verify
 * @desc    Vérifier statut paiement via PawaPay
 * @access  Private
 */
router.get(
  '/:id/verify',
  authMiddleware,
  paymentValidator.validateId,
  verifyPayment
);


/**
 * @route   POST /api/v1/payments/initiate
 * @desc    Initier un paiement PawaPay
 * @access  Private (Buyer)
 */
router.post(
  '/initiate',
  paymentInitiateLimiter,
  authMiddleware,
  paymentValidator.validateInitiate,
  initiatePayment
);

/**
 * @route   PATCH /api/v1/payments/:id/cancel
 * @desc    Annuler un paiement en attente
 * @access  Private
 */
router.patch(
  '/:id/cancel',
  mutationLimiter,
  authMiddleware,
  paymentValidator.validateId,
  cancelPayment
);

module.exports = router;