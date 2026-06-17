'use strict';



/**
 * Gèle récursivement un tableau d'items (objets ou primitives).
 * Utilisé pour les listes de détails (ex. PAWAPAY_CORRESPONDENT_DETAILS).
 */
const freezeList = (items) => Object.freeze(items.map((item) => (
  item && typeof item === 'object' ? Object.freeze(item) : item
)));


const ROLES = Object.freeze({
  BUYER:  'buyer',
  SELLER: 'seller',
  ADMIN:  'admin',
});


const SELLER_STATUS = Object.freeze({
  PENDING:   'pending',
  APPROVED:  'approved',
  REJECTED:  'rejected',
  SUSPENDED: 'suspended',
});


const PAYMENT_METHODS = Object.freeze({
  PAWAPAY: 'pawapay',
});

/** Correspondants PawaPay disponibles pour le Cameroun (B2C/C2B). */
const PAWAPAY_CORRESPONDENT_DETAILS = freezeList([
  { id: 'MTN_MOMO_CMR', label: 'MTN Mobile Money Cameroon' },
  { id: 'ORANGE_CMR',   label: 'Orange Money Cameroon'     },
]);

/** Liste des identifiants correspondants (pour validation Joi, etc.) */
const PAWAPAY_CORRESPONDENTS = Object.freeze(
  PAWAPAY_CORRESPONDENT_DETAILS.map(({ id }) => id)
);


const ORDER_STATUS = Object.freeze({
  PENDING:    'pending',
  PAID:       'paid',
  CONFIRMED:  'confirmed',
  PROCESSING: 'processing',
  SHIPPED:    'shipped',
  DELIVERED:  'delivered',
  COMPLETED:  'completed',
  DISPUTED:   'disputed',
  CANCELLED:  'cancelled',
  REFUNDED:   'refunded',
});


const PAYMENT_STATUS = Object.freeze({
  PENDING:    'pending',
  PROCESSING: 'processing',
  SUCCESS:    'success',
  FAILED:     'failed',
  CANCELLED:  'cancelled',
  REFUNDED:   'refunded',
});


const PAYOUT_STATUS = Object.freeze({
  REQUESTED:  'requested',
  PROCESSING: 'processing',
  PAID:       'paid',
  FAILED:     'failed',
});


const REFUND_STATUS = Object.freeze({
  REQUESTED:  'requested',
  PROCESSING: 'processing',
  REFUNDED:   'refunded',
  FAILED:     'failed',
});


const DELIVERY_STATUS = Object.freeze({
  PENDING:    'pending',
  ASSIGNED:   'assigned',
  IN_TRANSIT: 'in_transit',
  DELIVERED:  'delivered',
  FAILED:     'failed',
  RETURNED:   'returned',
  CANCELLED:  'cancelled',
});


const RETURN_STATUS = Object.freeze({
  REQUESTED: 'requested',
  APPROVED:  'approved',
  REJECTED:  'rejected',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

/**
 * Motifs de retour acceptés.
 * Centralisé ici pour éviter les strings inline dans return.validator et return.service.
 */
const RETURN_REASON = Object.freeze({
  DEFECTIVE:       'defective',
  WRONG_ITEM:      'wrong_item',
  NOT_AS_DESCRIBED:'not_as_described',
  CHANGED_MIND:    'changed_mind',
  OTHER:           'other',
});


const NOTIFICATION_TYPE = Object.freeze({
  PAYMENT_SUCCESS:  'payment_success',
  PAYMENT_FAILED:   'payment_failed',
  NEW_ORDER_PAID:   'new_order_paid',
  ORDER_PAID:       'order_paid',
  ORDER_SHIPPED:    'order_shipped',
  ORDER_DELIVERED:  'order_delivered',
  ORDER_CANCELLED:  'order_cancelled',
  LOW_STOCK:        'low_stock',
  ACCOUNT_VERIFIED: 'account_verified',
  PAYOUT_PAID:      'payout_paid',       // notif vendeur : virement reçu
  PAYOUT_FAILED:    'payout_failed',     // notif vendeur : virement échoué
  REFUND_PROCESSED: 'refund_processed',  // notif acheteur : remboursement effectué
  GENERAL:          'general',
});

/**
 * Tableau des valeurs de NOTIFICATION_TYPE.
 * Utile pour Joi.valid(...NOTIFICATION_TYPES) dans les validators.
 * ce tableau est dérivé automatiquement et se met à jour si NOTIFICATION_TYPE évolue.
 */
const NOTIFICATION_TYPES = Object.freeze(Object.values(NOTIFICATION_TYPE));


/**
 * Utilisé dans WalletTransaction.model, wallet.service, wallet.validator.
 */
const WALLET_TRANSACTION_TYPE = Object.freeze({
  CREDIT:     'credit',      // crédit générique (ex. remboursement reçu)
  DEBIT:      'debit',       // débit générique (ex. achat)
  COMMISSION: 'commission',  // commission prélevée sur une vente
  PAYOUT:     'payout',      // virement vers compte bancaire/mobile
  REFUND:     'refund',      // remboursement vers le wallet
});


/**
 * Utilisé dans Commission.model, commission.service, commission.validator.
 */
const COMMISSION_TYPE = Object.freeze({
  SALE:   'sale',   // commission prélevée sur une vente
  REFUND: 'refund', // restitution de commission suite à remboursement
});


/**
 * Utilisé dans Webhook.model, webhook.service, webhook.validator.
 *
 * Préfixe de domaine : <domaine>.<événement>
 * Convention snake_case cohérente avec PawaPay et les standards REST webhook.
 */
const WEBHOOK_EVENT_TYPE = Object.freeze({
  // Paiements
  PAYMENT_SUCCESS:   'payment.success',
  PAYMENT_FAILED:    'payment.failed',
  PAYMENT_CANCELLED: 'payment.cancelled',

  // Commandes
  ORDER_CREATED:     'order.created',
  ORDER_PAID:        'order.paid',
  ORDER_SHIPPED:     'order.shipped',
  ORDER_DELIVERED:   'order.delivered',
  ORDER_CANCELLED:   'order.cancelled',
  ORDER_REFUNDED:    'order.refunded',

  // Payouts
  PAYOUT_PAID:       'payout.paid',
  PAYOUT_FAILED:     'payout.failed',

  // Remboursements
  REFUND_PROCESSED:  'refund.processed',
  REFUND_FAILED:     'refund.failed',
});


module.exports = {
  ROLES,
  SELLER_STATUS,
  PAYMENT_METHODS,
  PAWAPAY_CORRESPONDENT_DETAILS,
  PAWAPAY_CORRESPONDENTS,
  ORDER_STATUS,
  PAYMENT_STATUS,
  PAYOUT_STATUS,
  REFUND_STATUS,
  DELIVERY_STATUS,
  RETURN_STATUS,
  RETURN_REASON,
  NOTIFICATION_TYPE,
  NOTIFICATION_TYPES,
  WALLET_TRANSACTION_TYPE,
  COMMISSION_TYPE,
  WEBHOOK_EVENT_TYPE,
};