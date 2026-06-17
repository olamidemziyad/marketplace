'use strict';

module.exports = {
  authService: require('./auth.service'),
  userService: require('./user.service'),
  sellerService: require('./seller.service'),
  categoryService: require('./category.service'),
  storeService: require('./store.service'),
  productService: require('./product.service'),
  productVariantService: require('./productVariant.service'),
  searchService: require('./search.service'),
  deliveryService: require('./delivery.service'),
  notificationService: require('./notification.service'),
  reviewService: require('./review.service'),
  returnService: require('./return.service'),
  commissionService: require('./commission.service'),
  walletService: require('./wallet.service'),
  cartService: require('./cart.service'),
  orderService: require('./order.service'),
  payoutService: require('./payout.service'),
  refundService: require('./refund.service'),
  paymentService: require('./payment/payment.service'),
};
