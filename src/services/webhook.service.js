'use strict';

const {
  Payment, Order, User, SellerProfile,
  LedgerEntry, WebhookEvent, Payout,
} = require('../models');
const {
  verifyWebhookSignature,
  mapPawapayStatus,
  getReadableFailureReason,
} = require('../services/pawapay.service');
const { canAdminTransitionOrderStatus } = require('../utils/orderStatus');
const commissionService   = require('../services/commission.service');
const notificationService = require('../services/notification.service');
const createError         = require('../utils/createError');
const logger              = require('../utils/logger');
const sequelize           = require('../config/database');


/**
 * Extrait le rawBody et le payload depuis req.
 *
 * Architecture :
 * - Si le middleware `express.raw()` est configuré sur cette route,
 *   req.body est un Buffer → rawBody fiable pour la vérification HMAC.
 * - Si express.json() est actif, req.body est déjà un objet →
 *   rawBody reconstruit par JSON.stringify n'est PAS fiable pour HMAC
 *   (ordre des clés non garanti). Dans ce cas la vérif HMAC échouera
 *   systématiquement — configurer express.raw() sur /webhooks est obligatoire.
 *
 * On ne tente PAS de reconstruire un rawBody depuis un objet parsé.
 */
const parseRawPayload = (req) => {
  if (Buffer.isBuffer(req.body)) {
    const rawBody = req.body.toString('utf8');
    try {
      return { rawBody, payload: JSON.parse(rawBody) };
    } catch (_err) {
      return { rawBody, payload: null };
    }
  }

  // Body déjà parsé par express.json() — rawBody non fiable pour HMAC
  return { rawBody: null, payload: req.body || {} };
};

const fetchPaymentWithUser = (providerTransactionId) =>
  Payment.findOne({
    where:   { providerTransactionId },
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
  });

const fetchOrderWithActors = (orderId, transaction) =>
  Order.findOne({
    where: { id: orderId },
    include: [
      { model: User, as: 'buyer',  attributes: ['id', 'name', 'email'] },
      {
        model:      User,
        as:         'seller',
        attributes: ['id', 'name', 'email'],
        include: [{ model: SellerProfile, as: 'sellerProfile', attributes: ['id', 'shopName', 'status'] }],
      },
    ],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });


const writeLedgerEntry = async (entryPayload) => {
  try {
    await LedgerEntry.create(entryPayload);
  } catch (error) {
    logger.error('ledger.write.failed', { error: error.message, entryPayload });
  }
};


/**
 * Crée un WebhookEvent si non existant (idempotence par eventKey unique).
 * Retourne { event, alreadyProcessed }.
 */
const registerWebhookEvent = async ({
  provider, source, eventId, eventKey, paymentId, orderId, payload,
}) => {
  const [event, created] = await WebhookEvent.findOrCreate({
    where:    { eventKey },
    defaults: {
      provider,
      source,
      eventId:   eventId   || null,
      eventKey,
      paymentId: paymentId || null,
      orderId:   orderId   || null,
      status:    'received',
      payload,
    },
  });

  return { event, alreadyProcessed: !created };
};


const handleSuccessSideEffects = async (payment) => {
  const transaction = await sequelize.transaction();
  try {
    const order = await fetchOrderWithActors(payment.orderId, transaction);
    if (!order) {
      await transaction.rollback();
      return;
    }

    const updates = { paymentId: payment.id };
    if (canAdminTransitionOrderStatus(order.status, 'paid')) {
      updates.status = 'paid';
    }
    await order.update(updates, { transaction });
    await transaction.commit();

    try {
      await commissionService.settleOrderCommission({
        orderId:   order.id,
        paymentId: payment.id,
      });
    } catch (commissionError) {
      logger.error('commission.settle.failed', {
        error:     commissionError.message,
        orderId:   order.id,
        paymentId: payment.id,
      });
    }

    await writeLedgerEntry({
      type:      'payment_success',
      direction: 'credit',
      amount:    payment.amount,
      currency:  payment.currency || 'XAF',
      paymentId: payment.id,
      orderId:   payment.orderId || null,
      userId:    payment.userId  || null,
      reference: `PAY-${payment.id}`,
      metadata:  { paymentMethod: payment.paymentMethod },
    });

    notificationService.notify({
      userId:  order.buyerId,
      type:    'payment_success',
      channel: 'email',
      email:   order.buyer?.email || payment.user?.email,
      payload: {
        buyerName:     order.buyer?.name || payment.user?.name,
        orderNumber:   order.orderNumber,
        orderId:       order.id,
        amount:        payment.amount,
        currency:      payment.currency || 'XAF',
        paymentMethod: payment.paymentMethod,
      },
    }).catch(err => logger.error('webhook.notify.buyer.failed', { error: err.message }));

    notificationService.notify({
      userId:  order.sellerId,
      type:    'new_order_paid',
      channel: 'email',
      email:   order.seller?.email || null,
      payload: {
        sellerName:  order.seller?.sellerProfile?.shopName || order.seller?.name,
        orderNumber: order.orderNumber,
        orderId:     order.id,
        amount:      order.totalAmount,
        currency:    payment.currency || 'XAF',
        buyerName:   order.buyer?.name,
      },
    }).catch(err => logger.error('webhook.notify.seller.failed', { error: err.message }));

  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    throw err;
  }
};


const handleFailedSideEffects = async (payment) => {
  const order = await Order.findOne({
    where:   { id: payment.orderId },
    include: [{ model: User, as: 'buyer', attributes: ['id', 'name', 'email'] }],
  });

  if (!order) return;

  notificationService.notify({
    userId:  order.buyerId,
    type:    'payment_failed',
    channel: 'email',
    email:   order.buyer?.email || payment.user?.email,
    payload: {
      buyerName:     order.buyer?.name || payment.user?.name,
      orderNumber:   order.orderNumber,
      orderId:       order.id,
      amount:        payment.amount,
      currency:      payment.currency || 'XAF',
      failureReason: payment.failureReason || 'Erreur de paiement',
      paymentMethod: payment.paymentMethod,
    },
  }).catch(err => logger.error('webhook.notify.buyer_failed.failed', { error: err.message }));
};


/**
 * Orchestre la mise à jour du paiement et déclenche les side effects.
 * Garantit l'idempotence via registerWebhookEvent (eventKey unique).
 * Retourne { alreadyProcessed: boolean }.
 */
const processPaymentWebhook = async ({ payment, providerName, parsedPayload, rawPayload }) => {
  const previousStatus = payment.status;
  const eventKey = [
    providerName,
    parsedPayload.providerTransactionId,
    parsedPayload.providerStatus || 'unknown',
    parsedPayload.eventId        || 'noevent',
  ].join(':');

  const registeredEvent = await registerWebhookEvent({
    provider:  providerName,
    source:    'mobile_money',
    eventId:   parsedPayload.eventId || null,
    eventKey,
    paymentId: payment.id,
    orderId:   payment.orderId || null,
    payload:   rawPayload,
  });

  if (registeredEvent.alreadyProcessed) return { alreadyProcessed: true };

  try {
    await payment.update({
      status:         parsedPayload.internalStatus,
      webhookPayload: rawPayload,
      processedAt:    parsedPayload.internalStatus === 'success' ? new Date() : payment.processedAt,
      failureReason:  parsedPayload.failureReason
        ? getReadableFailureReason(parsedPayload.failureReason)
        : null,
      metadata: {
        ...(payment.metadata || {}),
        paymentProvider:        providerName,
        providerStatus:         parsedPayload.providerStatus,
        providerReceivedAmount: parsedPayload.receivedAmount,
        webhookReceivedAt:      new Date(),
        lastWebhookEventKey:    eventKey,
      },
    });

    if (parsedPayload.internalStatus === 'success' && previousStatus !== 'success') {
      await handleSuccessSideEffects(payment);
    }

    if (parsedPayload.internalStatus === 'failed' && previousStatus !== 'failed') {
      await handleFailedSideEffects(payment);
    }

    await registeredEvent.event.update({ status: 'processed', processedAt: new Date() });

    return { alreadyProcessed: false };
  } catch (error) {
    await registeredEvent.event.update({
      status:       'failed',
      errorMessage: error.message,
      processedAt:  new Date(),
    });
    throw error;
  }
};


const processPayoutWebhook = async ({
  payout, providerTransactionId, providerStatus, internalStatus, failureCode, rawPayload,
}) => {
  const previousStatus = payout.status;
  const eventKey       = `pawapay:${providerTransactionId}:${providerStatus}:payout`;

  const registeredEvent = await registerWebhookEvent({
    provider:  'pawapay',
    source:    'pawapay_payout',
    eventId:   providerTransactionId || null,
    eventKey,
    paymentId: null,
    orderId:   null,
    payload:   rawPayload,
  });

  if (registeredEvent.alreadyProcessed) return { alreadyProcessed: true };

  try {
    await payout.update({
      status:        internalStatus === 'success' ? 'paid' : internalStatus,
      paidAt:        internalStatus === 'success' ? new Date() : payout.paidAt,
      failureReason: internalStatus === 'failed'  ? failureCode : null,
      metadata: {
        ...(payout.metadata || {}),
        lastProviderUpdate:   new Date(),
        latestWebhookPayload: rawPayload,
      },
    });

    if (internalStatus === 'success' && previousStatus !== 'paid') {
      const seller = await User.findByPk(payout.sellerId, {
        include: [{ model: SellerProfile, as: 'sellerProfile' }],
      });
      if (seller) {
        notificationService.notify({
          userId:  seller.id,
          type:    'payout_success',
          channel: 'email',
          email:   seller.email,
          payload: {
            sellerName: seller.sellerProfile?.shopName || seller.name,
            amount:     payout.amount,
            currency:   payout.currency,
            reference:  payout.reference,
          },
        }).catch(err => logger.error('webhook.payout.notify.failed', { error: err.message }));
      }
    }

    await registeredEvent.event.update({ status: 'processed', processedAt: new Date() });

    return { alreadyProcessed: false };

  } catch (error) {
    logger.error('webhook.payout.update.failed', {
      error:                error.message,
      providerTransactionId,
    });

    await registeredEvent.event.update({
      status:       'failed',
      errorMessage: error.message,
      processedAt:  new Date(),
    });

    throw error;
  }
};


/**
 * Vérifie la signature HMAC, parse le payload, route vers deposit ou payout.
 *
 * Prérequis : la route /webhooks/pawapay doit être configurée avec
 * express.raw({ type: 'application/json' }) pour que req.body soit un Buffer
 * et que la vérification HMAC soit fiable.
 *
 * Lève un createError en cas d'erreur métier attendue.
 * Retourne { result: 'processed' | 'already_processed' | 'not_found' }.
 */
const handlePawapayWebhookService = async (req) => {
  const { rawBody, payload } = parseRawPayload(req);
  const signature = req.headers['x-pawapay-signature'] || '';

  // rawBody null = body déjà parsé par express.json() → HMAC non vérifiable
  if (!rawBody) {
    throw createError('Raw body unavailable — configure express.raw() on this route', 500, 'WEBHOOK_RAW_BODY_MISSING');
  }

  if (!verifyWebhookSignature(rawBody, signature)) {
    throw createError('Invalid signature', 401, 'WEBHOOK_INVALID_SIGNATURE');
  }

  if (!payload) {
    throw createError('Invalid JSON payload', 400, 'WEBHOOK_INVALID_PAYLOAD');
  }

  const providerTransactionId = payload.depositId || payload.payoutId || null;
  const providerStatus        = payload.status    || null;
  const internalStatus        = mapPawapayStatus(providerStatus);
  const failureCode           = payload.failureReason?.failureCode || null;

  if (!providerTransactionId) {
    throw createError('depositId ou payoutId introuvable dans le payload', 400, 'WEBHOOK_MISSING_TRANSACTION_ID');
  }

  const payment = await fetchPaymentWithUser(providerTransactionId);

  if (payment) {
    const parsedPayload = {
      providerTransactionId,
      providerStatus,
      internalStatus,
      failureReason:  failureCode ? getReadableFailureReason(failureCode) : null,
      receivedAmount: payload.receivedAmount || null,
      eventId:        payload.depositId      || null,
    };

    const processed = await processPaymentWebhook({
      payment,
      providerName:  'pawapay',
      parsedPayload,
      rawPayload:    payload,
    });

    return { result: processed.alreadyProcessed ? 'already_processed' : 'processed' };
  }

  const payout = await Payout.findOne({ where: { reference: providerTransactionId } });

  if (payout) {
    const processed = await processPayoutWebhook({
      payout,
      providerTransactionId,
      providerStatus,
      internalStatus,
      failureCode,
      rawPayload: payload,
    });

    return { result: processed.alreadyProcessed ? 'already_processed' : 'processed' };
  }

  // Transaction introuvable — on logge mais on retourne 200 pour éviter les retries PawaPay
  logger.warn('webhook.pawapay.transaction_not_found', { providerTransactionId });
  return { result: 'not_found' };
};

module.exports = {
  handlePawapayWebhookService,
  // Exports nommés pour les tests unitaires
  parseRawPayload,
  registerWebhookEvent,
  processPaymentWebhook,
  processPayoutWebhook,
  handleSuccessSideEffects,
  handleFailedSideEffects,
};