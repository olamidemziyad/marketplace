'use strict';


const orderService        = require('../services/order.service');
const notificationService = require('../services/notification.service');
const { User }            = require('../models');
const { ROLES }           = require('../utils/constants');
const apiResponse         = require('../utils/apiResponse');
const logger              = require('../utils/logger');


const handleServiceError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : undefined
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Une erreur interne est survenue', 500);
};


exports.createCheckoutSession = async (req, res) => {
  try {
    const { sessionId, payment, orders, totalAmount } = await orderService.createCheckout(
      req.user.id,
      req.body,
      req.ip,
      req.get('user-agent')
    );

    notificationService.notify({
      userId:  req.user.id,
      type:    'order_created',
      channel: 'email',
      payload: {
        orderNumber:   orders.length > 1 ? 'Multiple' : orders[0].orderNumber,
        totalAmount,
        currency:      payment.currency,
        ordersCount:   orders.length,
        paymentMethod: payment.paymentMethod,
      },
    }).catch(err => logger.error('order.checkout.notify.failed', { error: err.message }));

    return apiResponse.created(res, {
      sessionId,
      payment: {
        id:            payment.id,
        amount:        payment.amount,
        status:        payment.status,
        paymentMethod: payment.paymentMethod,
      },
      orders: orders.map((o) => ({
        id:          o.id,
        orderNumber: o.orderNumber,
        sellerId:    o.sellerId,
        total:       o.totalAmount,
        status:      o.status,
      })),
      totalAmount,
      ordersCount: orders.length,
    }, 'Commandes créées avec succès');
  } catch (error) {
    return handleServiceError(res, error, 'order.checkout.failed');
  }
};


exports.getOrdersBySession = async (req, res) => {
  try {
    const { sessionId } = req.validatedParams || {};
    const orders = await orderService.getOrdersBySession(
      sessionId,
      req.user.id,
      req.user.role === ROLES.ADMIN
    );

    return apiResponse.success(res, {
      sessionId,
      orders,
      summary: {
        totalOrders:   orders.length,
        totalAmount:   orders.reduce((sum, o) => sum + parseInt(o.totalAmount, 10), 0),
        paymentStatus: orders[0].payment?.status,
      },
    });
  } catch (error) {
    return handleServiceError(res, error, 'order.get_by_session.failed');
  }
};


exports.getMyOrders = async (req, res) => {
  try {
    const result = await orderService.getMyOrders(req.user.id, req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination);
  } catch (error) {
    return handleServiceError(res, error, 'order.get_my_orders.failed');
  }
};


exports.getSellerOrders = async (req, res) => {
  try {
    const result = await orderService.getSellerOrders(req.user.id, req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination);
  } catch (error) {
    return handleServiceError(res, error, 'order.get_seller_orders.failed');
  }
};


exports.getAllOrders = async (req, res) => {
  try {
    const result = await orderService.getAllOrders(req.validatedQuery || {});
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination);
  } catch (error) {
    return handleServiceError(res, error, 'order.get_all.failed');
  }
};


exports.getOrderDetails = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const order = await orderService.getOrderDetails(
      orderId,
      req.user.id,
      req.user.role === ROLES.ADMIN
    );
    return apiResponse.success(res, order);
  } catch (error) {
    return handleServiceError(res, error, 'order.get_details.failed');
  }
};


exports.getOrderStats = async (req, res) => {
  try {
    const stats = await orderService.getOrderStats(
      req.user.id,
      req.user.role === ROLES.ADMIN
    );
    return apiResponse.success(res, stats);
  } catch (error) {
    return handleServiceError(res, error, 'order.get_stats.failed');
  }
};


exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const order = await orderService.updateOrderStatus(
      orderId,
      req.user.id,
      req.user.role === ROLES.ADMIN,
      req.body.status
    );
    return apiResponse.success(res, order, 'Statut mis à jour');
  } catch (error) {
    return handleServiceError(res, error, 'order.update_status.failed');
  }
};


exports.confirmOrderReceived = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const order = await orderService.confirmOrderReceived(orderId, req.user.id);

    notificationService.notify({
      userId:  order.sellerId,
      type:    'order_completed',
      channel: 'email',
      payload: {
        orderId:      order.id,
        orderNumber:  order.orderNumber,
        sellerAmount: order.sellerAmount,
        currency:     'XAF',
      },
    }).catch(err => logger.error('order.confirm_received.notify.failed', { error: err.message }));

    return apiResponse.success(res, order, 'Réception confirmée');
  } catch (error) {
    return handleServiceError(res, error, 'order.confirm_received.failed');
  }
};


exports.disputeOrder = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const order = await orderService.disputeOrder(orderId, req.user.id, req.body.reason);

    notificationService.notify({
      userId:  order.sellerId,
      type:    'order_disputed',
      channel: 'email',
      payload: { orderId: order.id, orderNumber: order.orderNumber, reason: req.body.reason },
    }).catch(err => logger.error('order.dispute.notify_seller.failed', { error: err.message }));

    User.findAll({ where: { role: ROLES.ADMIN }, attributes: ['id'], limit: 10 })
      .then((admins) =>
        Promise.all(admins.map((admin) =>
          notificationService.notify({
            userId:  admin.id,
            type:    'order_disputed',
            channel: 'in_app',
            payload: { orderId: order.id, orderNumber: order.orderNumber, reason: req.body.reason },
          }).catch(err => logger.error('order.dispute.notify_admin.failed', { error: err.message }))
        ))
      )
      .catch(err => logger.error('order.dispute.notify_admin_fetch.failed', { error: err.message }));

    return apiResponse.success(res, order, 'Litige ouvert');
  } catch (error) {
    return handleServiceError(res, error, 'order.dispute.failed');
  }
};


exports.resolveDispute = async (req, res) => {
  try {
    const { orderId }          = req.validatedParams || {};
    const { resolution, notes } = req.body;

    const order = await orderService.resolveDispute(orderId, req.user.id, resolution, notes);

    Promise.all([
      notificationService.notify({
        userId:  order.buyerId,
        type:    'dispute_resolved',
        channel: 'email',
        payload: { orderId: order.id, orderNumber: order.orderNumber, resolution, notes },
      }),
      notificationService.notify({
        userId:  order.sellerId,
        type:    'dispute_resolved',
        channel: 'email',
        payload: { orderId: order.id, orderNumber: order.orderNumber, resolution, notes },
      }),
    ]).catch(err => logger.error('order.resolve.notify.failed', { error: err.message }));

    return apiResponse.success(res, order, 'Litige résolu');
  } catch (error) {
    return handleServiceError(res, error, 'order.resolve_dispute.failed');
  }
};


exports.addTrackingNumber = async (req, res) => {
  try {
    const { orderId } = req.validatedParams || {};
    const order = await orderService.addTrackingNumber(
      orderId, req.user.id, req.body.trackingNumber
    );

    notificationService.notify({
      userId:  order.buyerId,
      type:    'tracking_added',
      channel: 'email',
      payload: {
        orderId:        order.id,
        orderNumber:    order.orderNumber,
        trackingNumber: req.body.trackingNumber.trim(),
      },
    }).catch(err => logger.error('order.add_tracking.notify_buyer.failed', { error: err.message }));

    return apiResponse.success(res, order, 'Numéro de suivi ajouté');
  } catch (error) {
    return handleServiceError(res, error, 'order.add_tracking.failed');
  }
};


exports.cancelOrder = async (req, res) => {
  try {
    const { orderId }            = req.validatedParams || {};
    const { order, refundRequired } = await orderService.cancelOrder(
      orderId,
      req.user.id,
      req.user.role === ROLES.ADMIN,
      req.body.reason
    );

    if (refundRequired) {
      notificationService.notify({
        userId:  order.buyerId,
        type:    'refund_pending',
        channel: 'email',
        payload: {
          orderId:     order.id,
          orderNumber: order.orderNumber,
          amount:      order.totalAmount,
          currency:    'XAF',
        },
      }).catch(err => logger.error('order.cancel.notify_buyer_refund.failed', { error: err.message }));
    }

    notificationService.notify({
      userId:  order.sellerId,
      type:    'order_cancelled',
      channel: 'email',
      payload: {
        orderId:        order.id,
        orderNumber:    order.orderNumber,
        reason:         req.body.reason,
        refundRequired,
      },
    }).catch(err => logger.error('order.cancel.notify_seller.failed', { error: err.message }));

    return apiResponse.success(res, order, 'Commande annulée');
  } catch (error) {
    return handleServiceError(res, error, 'order.cancel.failed');
  }
};