'use strict';


const express        = require('express');
const router         = express.Router();
const rateLimit      = require('express-rate-limit');
const cartValidator  = require('../validators/cart.validator');
const authMiddleware = require('../middlewares/auth.middleware');
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  getCartCount,
  validateCart,
  syncCartItems,
} = require('../controllers/cart.controller');


const cartMutationLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             30,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de modifications du panier, réessayez dans une minute.',
  },
});

const cartCheckoutLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de tentatives, réessayez dans une minute.',
  },
});


router.get('/',      authMiddleware, getCart);
router.get('/count', authMiddleware, getCartCount);


router.post(
  '/items',
  authMiddleware,
  cartMutationLimiter,
  cartValidator.validateAddToCart,
  addToCart
);

router.patch(
  '/items/:itemId',
  authMiddleware,
  cartMutationLimiter,
  cartValidator.validateUpdateCartItem,
  updateCartItem
);

router.delete(
  '/items/:itemId',
  authMiddleware,
  cartMutationLimiter,
  cartValidator.validateRemoveFromCart,
  removeFromCart
);

router.delete('/', authMiddleware, cartMutationLimiter, clearCart);


router.post('/validate', authMiddleware, cartCheckoutLimiter, validateCart);
router.post('/sync',     authMiddleware, cartCheckoutLimiter, syncCartItems);

module.exports = router;