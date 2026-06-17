'use strict';


const authRoutes         = require('./auth.routes');
const userRoutes         = require('./user.routes');
const productRoutes      = require('./product.routes');
const orderRoutes        = require('./order.routes');
const paymentRoutes      = require('./payment.routes');
const sellerRoutes       = require('./seller.routes');
const webhookRoutes      = require('./webhook.routes');
const categoryRoutes     = require('./category.routes');
const searchRoutes       = require('./search.routes');
const deliveryRoutes     = require('./delivery.routes');
const reviewRoutes       = require('./review.routes');
const storeRoutes        = require('./store.routes');
const addressRoutes      = require('./address.routes');
const cartRoutes         = require('./cart.routes');
const adminRoutes        = require('./admin.routes');
const returnRoutes       = require('./return.routes');
const walletRoutes       = require('./wallet.routes');
const commissionRoutes   = require('./commission.routes');
const refundRoutes       = require('./refund.routes');
const payoutRoutes       = require('./payout.routes');
const mailTestRoutes     = require('./mailTest.routes');
const notificationRoutes = require('./notification.routes');

// les sous-routes de product.routes.js (/:productId/images et /:productId/variants)
// Ils n'ont pas besoin d'être montés ici séparément — product.routes.js
// les monte déjà via router.use('/:productId/images', productImageRoutes)
// et router.use('/:productId/variants', productVariantRoutes).
// Ce fichier est complet tel quel.

const mountRoutes = (app) => {

  app.use('/api/auth',          authRoutes);
  app.use('/api/users',         userRoutes);
  app.use('/api/products',      productRoutes);   // inclut /products/:id/images et /products/:id/variants
  app.use('/api/orders',        orderRoutes);
  app.use('/api/payments',      paymentRoutes);
  app.use('/api/sellers',       sellerRoutes);
  app.use('/api/webhooks',      webhookRoutes);
  app.use('/api/categories',    categoryRoutes);
  app.use('/api/search',        searchRoutes);
  app.use('/api/deliveries',    deliveryRoutes);
  app.use('/api/reviews',       reviewRoutes);
  app.use('/api/stores',        storeRoutes);
  app.use('/api/addresses',     addressRoutes);
  app.use('/api/cart',          cartRoutes);
  app.use('/api/admin',         adminRoutes);
  app.use('/api/returns',       returnRoutes);
  app.use('/api/wallets',       walletRoutes);
  app.use('/api/commissions',   commissionRoutes);
  app.use('/api/refunds',       refundRoutes);
  app.use('/api/payouts',       payoutRoutes);
  app.use('/api/notifications', notificationRoutes);

  if (process.env.NODE_ENV !== 'production') {
    app.use('/api/test', mailTestRoutes);
  }
};

module.exports = mountRoutes;