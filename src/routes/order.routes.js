'use strict';

const express    = require('express');
const rateLimit  = require('express-rate-limit');
const router     = express.Router();

const orderController       = require('../controllers/order.controller');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const {
  validateCheckout,
  validateUpdateStatus,
  validateTrackingNumber,
  validateCancelOrder,
  validateDisputeOrder,
  validateResolveDispute,
  validateSessionId,
  validateOrderId,
  validateOrderListQuery,
  validateAdminOrderListQuery,
} = require('../validators/order.validator');


/**
 * Limite stricte pour éviter le spam de commandes.
 */
const checkoutLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              5,
  standardHeaders:  true,
  legacyHeaders:    false,
  message: { success: false, message: 'Trop de tentatives de checkout. Réessayez dans 15 minutes.' },
});

/**
 * Mutations standard : changements d'état, tracking, annulation, litige, résolution.
 */
const mutationLimiter = rateLimit({
  windowMs:         15 * 60 * 1000, // 15 minutes
  max:              30,
  standardHeaders:  true,
  legacyHeaders:    false,
  message: { success: false, message: 'Trop de requêtes. Réessayez dans 15 minutes.' },
});


/**
 * @route   GET /api/v1/orders/stats
 * @desc    Statistiques commandes (vendeur = ses stats, admin = global)
 * @access  Private (Seller, Admin)
 */
router.get(
  '/stats',
  authMiddleware,
  authorize('seller', 'admin'),
  orderController.getOrderStats
);


/**
 * @route   POST /api/v1/orders/checkout
 * @desc    Créer des commandes depuis le panier (multi-vendeurs)
 * @access  Private (Buyer)
 */
router.post(
  '/checkout',
  checkoutLimiter,
  authMiddleware,
  authorize('buyer'),
  validateCheckout,
  orderController.createCheckoutSession
);

/**
 * @route   GET /api/v1/orders/session/:sessionId
 * @desc    Récupérer toutes les commandes d'une session
 * @access  Private (Buyer, Admin)
 */
router.get(
  '/session/:sessionId',
  authMiddleware,
  authorize('buyer', 'admin'),
  validateSessionId,
  orderController.getOrdersBySession
);


/**
 * @route   GET /api/v1/orders/my-orders
 * @desc    Liste de mes commandes (acheteur)
 * @access  Private (Buyer)
 */
router.get(
  '/my-orders',
  authMiddleware,
  authorize('buyer'),
  validateOrderListQuery,
  orderController.getMyOrders
);

/**
 * @route   GET /api/v1/orders/seller/orders
 * @desc    Liste des commandes reçues (vendeur)
 * @access  Private (Seller)
 */
router.get(
  '/seller/orders',
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  validateOrderListQuery,
  orderController.getSellerOrders
);

/**
 * @route   GET /api/v1/orders/admin
 * @desc    Liste de toutes les commandes
 * @access  Private (Admin)
 */
router.get(
  '/admin',
  authMiddleware,
  authorize('admin'),
  validateAdminOrderListQuery,
  orderController.getAllOrders
);


/**
 * @route   GET /api/v1/orders/:orderId
 * @desc    Détails d'une commande spécifique
 * @access  Private (Buyer, Seller, Admin)
 */
router.get(
  '/:orderId',
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  validateOrderId,
  orderController.getOrderDetails
);


/**
 * @route   PATCH /api/v1/orders/:orderId/confirm-received
 * @desc    Acheteur confirme la réception → passe en completed
 * @access  Private (Buyer)
 */
router.patch(
  '/:orderId/confirm-received',
  mutationLimiter,
  authMiddleware,
  authorize('buyer'),
  validateOrderId,
  orderController.confirmOrderReceived
);

/**
 * @route   PATCH /api/v1/orders/:orderId/dispute
 * @desc    Acheteur ouvre un litige
 * @access  Private (Buyer)
 */
router.patch(
  '/:orderId/dispute',
  mutationLimiter,
  authMiddleware,
  authorize('buyer'),
  validateDisputeOrder,
  orderController.disputeOrder
);

/**
 * @route   PATCH /api/v1/orders/:orderId/cancel
 * @desc    Annuler une commande (buyer, seller ou admin)
 * @access  Private (Buyer, Seller, Admin)
 */
router.patch(
  '/:orderId/cancel',
  mutationLimiter,
  authMiddleware,
  authorize('buyer', 'seller', 'admin'),
  (req, res, next) => (req.user.role === 'seller' ? requireApprovedSeller(req, res, next) : next()),
  validateCancelOrder,
  orderController.cancelOrder
);


/**
 * @route   PATCH /api/v1/orders/:orderId/status
 * @desc    Mettre à jour le statut d'une commande
 * @access  Private (Seller, Admin)
 */
router.patch(
  '/:orderId/status',
  mutationLimiter,
  authMiddleware,
  authorize('seller', 'admin'),
  (req, res, next) => (req.user.role === 'admin' ? next() : requireApprovedSeller(req, res, next)),
  validateUpdateStatus,
  orderController.updateOrderStatus
);

/**
 * @route   PATCH /api/v1/orders/:orderId/tracking
 * @access  Private (Seller)
 */
router.patch(
  '/:orderId/tracking',
  mutationLimiter,
  authMiddleware,
  authorize('seller'),
  requireApprovedSeller,
  validateTrackingNumber,
  orderController.addTrackingNumber
);


/**
 * @route   PATCH /api/v1/orders/:orderId/resolve
 * @desc    Admin résout un litige (refund ou reject)
 * @access  Private (Admin)
 */
router.patch(
  '/:orderId/resolve',
  mutationLimiter,
  authMiddleware,
  authorize('admin'),
  validateResolveDispute,
  orderController.resolveDispute
);

module.exports = router;