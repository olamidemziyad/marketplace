'use strict';


const { v4: uuidv4 } = require('uuid');
const { Op }         = require('sequelize');
const {
  Order, OrderItem, Product, Cart, CartItem,
  Payment, Delivery, Address, User, SellerProfile,
} = require('../models');
const sequelize                    = require('../config/database');
const {
  canTransitionOrderStatus,
  canAdminTransitionOrderStatus,
} = require('../utils/orderStatus');
const { getPagination, formatPage } = require('../utils/pagination');
const logger                        = require('../utils/logger');
const createError                   = require('../utils/createError');
const {
  enqueueOrderSettlement,
  enqueueOrderRefund,
}                                   = require('../workers/queues/order.queue');
const cartService                   = require('./cart.service');
const productService                = require('./product.service');
const addressService                = require('./address.service');


const PLATFORM_FEE_RATE  = parseFloat(process.env.PLATFORM_FEE_RATE)     || 0.1;
const DEFAULT_SHIPPING   = parseInt(process.env.DEFAULT_SHIPPING_FEE, 10) || 1000;
const DISPUTE_DELAY_DAYS = parseInt(process.env.DISPUTE_DELAY_DAYS, 10)   || 7;


const getFullOrderIncludes = () => [
  {
    model: OrderItem, as: 'items',
    include: [{ model: Product, as: 'product' }],
  },
  {
    model: User, as: 'seller', attributes: ['id', 'name', 'email'],
    include: [{ model: SellerProfile, as: 'sellerProfile', attributes: ['id', 'shopName', 'status'] }],
  },
  { model: User,     as: 'buyer',    attributes: ['id', 'name', 'email'] },
  { model: Address,  as: 'address' },
  { model: Payment,  as: 'payment' },
  { model: Delivery, as: 'delivery' },
];

const getOrderListIncludes = () => [
  {
    model: OrderItem, as: 'items',
    include: [{ model: Product, as: 'product', attributes: ['id', 'title', 'price'] }],
  },
  { model: Payment,  as: 'payment',  attributes: ['id', 'status', 'paymentMethod'] },
  { model: Delivery, as: 'delivery' },
];


const buildOrderNumber = () =>
  `ORD-${Date.now()}-${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`;

const buildProductSnapshot = (product) => ({
  id:       product.id,
  title:    product.title,
  slug:     product.slug     || null,
  imageUrl: product.imageUrl || null,
  price:    product.price,
});


const _resolveOrCreateAddress = async (userId, addressId, shippingAddress, transaction) => {
  if (!addressId && shippingAddress) {
    const newAddress = await addressService.createAddressInTransaction(
      userId, shippingAddress, transaction
    );
    return newAddress.id;
  }
  return addressId;
};

const _buildOrdersFromCart = async (
  userId, cart, finalAddressId, customerNotes, sessionId, transaction
) => {
  const itemsBySeller = {};
  for (const item of cart.items) {
    const sellerId = item.product.sellerId;
    if (!itemsBySeller[sellerId]) itemsBySeller[sellerId] = [];
    itemsBySeller[sellerId].push(item);
  }

  const orders = [];

  for (const [sellerId, items] of Object.entries(itemsBySeller)) {
    const subtotal    = items.reduce((sum, item) => sum + parseInt(item.subtotal, 10), 0);
    const shippingFee = DEFAULT_SHIPPING;
    const platformFee = Math.round(subtotal * PLATFORM_FEE_RATE);
    const totalAmount = subtotal + shippingFee;

    const order = await Order.create({
      orderNumber:   buildOrderNumber(),
      sessionId,
      buyerId:       userId,
      sellerId,
      addressId:     finalAddressId,
      status:        'pending',
      subtotal,
      shippingFee,
      platformFee,
      totalAmount,
      customerNotes: customerNotes || null,
    }, { transaction });

    for (const item of items) {
      const product = await Product.findByPk(item.productId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!product || !product.isActive) {
        throw createError(`Produit "${item.product?.title}" indisponible`, 400, 'PRODUCT_UNAVAILABLE');
      }
      if (product.stock < item.quantity) {
        throw createError(
          `Stock insuffisant pour "${product.title}" (disponible: ${product.stock})`,
          400, 'INSUFFICIENT_STOCK'
        );
      }

      await OrderItem.create({
        orderId:         order.id,
        productId:       item.productId,
        quantity:        item.quantity,
        price:           item.unitPrice,
        productName:     product.title,
        productSnapshot: buildProductSnapshot(product),
      }, { transaction });

      await productService.decrementStock(item.productId, item.quantity, transaction);
    }

    orders.push(order);
  }

  return orders;
};


const createCheckout = async (userId, body, ipAddress, userAgent) => {
  const {
    addressId, shippingAddress, paymentMethod,
    phoneNumber, customerNotes, correspondent,
  } = body;

  const normalizedPaymentMethod = String(paymentMethod || '').toLowerCase();
  const normalizedCorrespondent = String(correspondent || '').toUpperCase().trim();

  const transaction = await sequelize.transaction();
  try {
    const finalAddressId = await _resolveOrCreateAddress(
      userId, addressId, shippingAddress, transaction
    );

    const address = await Address.findOne({ where: { id: finalAddressId, userId }, transaction });
    if (!address) throw createError('Adresse introuvable.', 404, 'ADDRESS_NOT_FOUND');

    const cart = await Cart.findOne({
      where:   { userId, status: 'active' },
      include: [{ model: CartItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
      transaction,
    });

    if (!cart || !cart.items || cart.items.length === 0) {
      throw createError('Votre panier est vide', 400, 'CART_EMPTY');
    }

    for (const item of cart.items) {
      if (!item.product || !item.product.isActive) {
        throw createError(
          `Le produit "${item.product?.title || 'inconnu'}" n'est plus disponible`,
          400, 'PRODUCT_UNAVAILABLE'
        );
      }
    }

    const sessionId   = uuidv4();
    const orders      = await _buildOrdersFromCart(
      userId, cart, finalAddressId, customerNotes, sessionId, transaction
    );
    const totalAmount = orders.reduce((sum, o) => sum + parseInt(o.totalAmount, 10), 0);

    const payment = await Payment.create({
      userId,
      sessionId,
      amount:        totalAmount,
      currency:      'XAF',
      paymentMethod: normalizedPaymentMethod,
      phoneNumber,
      status:        'pending',
      ipAddress,
      userAgent,
      metadata:      { correspondent: normalizedCorrespondent },
    }, { transaction });

    await Order.update({ paymentId: payment.id }, { where: { sessionId }, transaction });
    await cartService.markCartAsConverted(cart.id, transaction);

    await transaction.commit();
    return { sessionId, payment, orders, totalAmount };
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


const getOrdersBySession = async (sessionId, userId, isAdmin) => {
  const where = { sessionId };
  if (!isAdmin) where.buyerId = userId;

  const orders = await Order.findAll({
    where,
    include: getFullOrderIncludes(),
    order:   [['createdAt', 'DESC']],
  });

  if (!orders || orders.length === 0) {
    throw createError('Aucune commande trouvée pour cette session', 404, 'SESSION_NOT_FOUND');
  }
  return orders;
};

/**
 * Retourne { items, totalItems, page, totalPages, limit } compatible apiResponse.paginated
 */
const getMyOrders = async (userId, query) => {
  const { page, limit, offset } = getPagination(query, 20);
  const where = { buyerId: userId };
  if (query.status) where.status = query.status;

  const result = await Order.findAndCountAll({
    where,
    include: [
      ...getOrderListIncludes(),
      {
        model: User, as: 'seller', attributes: ['id', 'name', 'email'],
        include: [{ model: SellerProfile, as: 'sellerProfile', attributes: ['id', 'shopName', 'status'] }],
      },
    ],
    limit, offset,
    order:    [['createdAt', 'DESC']],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

const getSellerOrders = async (sellerId, query) => {
  const { page, limit, offset } = getPagination(query, 20);
  const where = { sellerId };
  if (query.status) where.status = query.status;

  const result = await Order.findAndCountAll({
    where,
    include: [
      ...getOrderListIncludes(),
      { model: User,    as: 'buyer',   attributes: ['id', 'name', 'email'] },
      { model: Address, as: 'address' },
    ],
    limit, offset,
    order:    [['createdAt', 'DESC']],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

const getAllOrders = async (query) => {
  const { page, limit, offset } = getPagination(query, 20);
  const where = {};
  if (query.status)   where.status   = query.status;
  if (query.sellerId) where.sellerId = query.sellerId;
  if (query.buyerId)  where.buyerId  = query.buyerId;

  const result = await Order.findAndCountAll({
    where,
    include: [
      ...getOrderListIncludes(),
      { model: User,    as: 'buyer',   attributes: ['id', 'name', 'email'] },
      { model: User,    as: 'seller',  attributes: ['id', 'name', 'email'] },
      { model: Address, as: 'address' },
    ],
    limit, offset,
    order:    [['createdAt', 'DESC']],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

const getOrderDetails = async (orderId, userId, isAdmin) => {
  const where = { id: orderId };
  if (!isAdmin) where[Op.or] = [{ buyerId: userId }, { sellerId: userId }];

  const order = await Order.findOne({ where, include: getFullOrderIncludes() });
  if (!order) throw createError('Commande non trouvée ou accès refusé', 404, 'ORDER_NOT_FOUND');
  return order;
};

const getOrderStats = async (userId, isAdmin) => {
  const where = isAdmin ? {} : { sellerId: userId };

  const statusCounts = await Order.findAll({
    where,
    attributes: [
      'status',
      [sequelize.fn('COUNT', sequelize.col('orders.id')),          'count'],
      [sequelize.fn('SUM',   sequelize.col('orders.totalAmount')), 'revenue'],
    ],
    group: ['status'],
    raw:   true,
  });

  const totals = await Order.findOne({
    where,
    attributes: [
      [sequelize.fn('COUNT', sequelize.col('orders.id')),           'totalOrders'],
      [sequelize.fn('SUM',   sequelize.col('orders.totalAmount')),  'totalRevenue'],
      [sequelize.fn('SUM',   sequelize.col('orders.platformFee')),  'totalPlatformFees'],
      [sequelize.fn('SUM',   sequelize.col('orders.sellerAmount')), 'totalSellerAmount'],
    ],
    raw: true,
  });

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const lastThirtyDays = await Order.count({
    where: { ...where, createdAt: { [Op.gte]: thirtyDaysAgo } },
  });

  return { byStatus: statusCounts, totals: totals || {}, lastThirtyDays };
};


const updateOrderStatus = async (orderId, userId, isAdmin, newStatus) => {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findOne({
      where: { id: orderId }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw createError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');

    if (!isAdmin && order.sellerId !== userId) {
      throw createError("Commande non trouvée ou vous n'êtes pas le vendeur", 404, 'ORDER_NOT_FOUND');
    }

    const canTransition = isAdmin
      ? canAdminTransitionOrderStatus(order.status, newStatus)
      : canTransitionOrderStatus(order.status, newStatus);

    if (!canTransition) {
      throw createError(`Transition invalide: ${order.status} → ${newStatus}`, 400, 'INVALID_TRANSITION');
    }

    if (isAdmin) {
      logger.warn('order.status.admin_override', {
        adminId: userId, orderId, from: order.status, to: newStatus,
      });
    }

    await order.update({
      status:      newStatus,
      deliveredAt: newStatus === 'delivered' ? new Date() : order.deliveredAt,
      completedAt: newStatus === 'completed' ? new Date() : order.completedAt,
    }, { transaction });

    await transaction.commit();
    return order;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};

const confirmOrderReceived = async (orderId, buyerId) => {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findOne({
      where: { id: orderId, buyerId }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!order)                        throw createError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');
    if (order.status !== 'delivered')  throw createError('Commande non encore livrée', 400, 'INVALID_STATUS');

    await order.update({ status: 'completed', completedAt: new Date() }, { transaction });
    await transaction.commit();

    enqueueOrderSettlement({
      orderId:      order.id,
      sellerId:     order.sellerId,
      sellerAmount: order.sellerAmount,
    }).catch(err => logger.error('order.confirm_received.enqueue_settlement.failed', {
      orderId: order.id, error: err.message,
    }));

    return order;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};

const disputeOrder = async (orderId, buyerId, reason) => {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findOne({
      where: { id: orderId, buyerId }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!order)                       throw createError('Commande introuvable', 404, 'ORDER_NOT_FOUND');
    if (order.status !== 'delivered') throw createError('Seule une commande livrée peut être disputée', 400, 'INVALID_STATUS');

    if (order.deliveredAt) {
      const limitDate = new Date(order.deliveredAt);
      limitDate.setDate(limitDate.getDate() + DISPUTE_DELAY_DAYS);
      if (new Date() > limitDate) {
        throw createError(
          `Délai de litige dépassé (${DISPUTE_DELAY_DAYS} jours après livraison)`,
          400, 'DISPUTE_DELAY_EXCEEDED'
        );
      }
    }

    await order.update({ status: 'disputed', disputeReason: reason, disputedAt: new Date() }, { transaction });
    await transaction.commit();
    return order;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};

const resolveDispute = async (orderId, adminId, resolution, notes) => {
  const order = await Order.findOne({ where: { id: orderId } });
  if (!order)                      throw createError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');
  if (order.status !== 'disputed') throw createError('Seule une commande en litige peut être résolue', 400, 'INVALID_STATUS');

  if (resolution === 'refund') {
    enqueueOrderRefund({
      orderId,
      buyerId:   order.buyerId,
      paymentId: order.paymentId,
      amount:    order.totalAmount,
      reason:    `Litige résolu en faveur acheteur. Notes admin: ${notes || ''}`.trim(),
    }).catch(err => logger.error('order.resolve_dispute.enqueue_refund.failed', { orderId, error: err.message }));

    logger.info('order.dispute.refund_enqueued', { adminId, orderId, notes });
    return order;
  }

  await order.update({ status: 'completed', completedAt: new Date() });
  logger.info('order.dispute.resolved', { adminId, orderId, resolution, notes });
  return order;
};

const addTrackingNumber = async (orderId, sellerId, trackingNumber) => {
  const order = await Order.findOne({ where: { id: orderId, sellerId } });
  if (!order) throw createError("Commande non trouvée ou vous n'êtes pas le vendeur", 404, 'ORDER_NOT_FOUND');
  if (!['confirmed', 'processing', 'shipped'].includes(order.status)) {
    throw createError("Impossible d'ajouter un suivi à ce stade", 400, 'INVALID_STATUS');
  }

  await order.update({ trackingNumber: trackingNumber.trim() });
  return order;
};

const cancelOrder = async (orderId, userId, isAdmin, reason) => {
  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findOne({
      where:   { id: orderId },
      include: [{ model: OrderItem, as: 'items' }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!order) throw createError('Commande non trouvée', 404, 'ORDER_NOT_FOUND');

    const isOwner       = order.buyerId  === userId;
    const isOrderSeller = order.sellerId === userId;
    if (!isAdmin && !isOwner && !isOrderSeller) {
      throw createError('Accès non autorisé', 403, 'FORBIDDEN');
    }

    if (!['pending', 'confirmed'].includes(order.status)) {
      throw createError('Cette commande ne peut plus être annulée', 400, 'INVALID_STATUS');
    }

    let refundRequired = false;
    const payment = order.paymentId
      ? await Payment.findByPk(order.paymentId, { transaction })
      : await Payment.findOne({ where: { sessionId: order.sessionId }, transaction });

    if (payment && ['success', 'completed'].includes(payment.status)) {
      logger.warn('order.cancel.refund_required', {
        orderId, paymentId: payment.id, paymentStatus: payment.status,
      });
      refundRequired = true;
    }

    for (const item of order.items) {
      await productService.incrementStock(item.productId, item.quantity, transaction);
    }

    await order.update({
      status:       'cancelled',
      cancelledAt:  new Date(),
      cancelReason: reason || null,
    }, { transaction });

    await transaction.commit();

    if (refundRequired && payment) {
      enqueueOrderRefund({
        orderId,
        buyerId:   order.buyerId,
        paymentId: payment.id,
        amount:    order.totalAmount,
        reason:    reason || 'Commande annulée',
      }).catch(err => logger.error('order.cancel.enqueue_refund.failed', { orderId, error: err.message }));
    }

    return { order, refundRequired };
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


module.exports = {
  getFullOrderIncludes,
  getOrderListIncludes,
  createCheckout,
  getOrdersBySession,
  getMyOrders,
  getSellerOrders,
  getAllOrders,
  getOrderDetails,
  getOrderStats,
  updateOrderStatus,
  confirmOrderReceived,
  disputeOrder,
  resolveDispute,
  addTrackingNumber,
  cancelOrder,
};