'use strict';

module.exports = {
  auth: require('./auth.validator'),
  product: require('./product.validator'),
  order: require('./order.validator'),
  payment: require('./payment.validator'),
};
