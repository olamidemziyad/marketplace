// services/payment/payment.service.js
'use strict';

/**
 * Payment service — PawaPay only
 * Correspondents are selected via PawaPay (ex: MTN_MOMO_CMR / ORANGE_CMR)
 */
const pawapay = require('../pawapay.service');
const { PAYMENT_METHODS, PAWAPAY_CORRESPONDENTS } = require('../../utils/constants');

const SUPPORTED_METHODS = [PAYMENT_METHODS.PAWAPAY];

const isSupportedPaymentMethod = (paymentMethod) =>
  SUPPORTED_METHODS.includes(String(paymentMethod || '').toLowerCase());

const normalizeCorrespondent = (value) => String(value || '').toUpperCase().trim();
const isSupportedCorrespondent = (value) =>
  PAWAPAY_CORRESPONDENTS.includes(normalizeCorrespondent(value));

/**
 * Initiate a deposit via PawaPay.
 * amount must be a positive integer (XAF has no decimal places).
 */
const initiateDeposit = ({ phoneNumber, amount, orderId, userId, paymentMethod, correspondent }) => {
  const resolvedCorrespondent = normalizeCorrespondent(correspondent);
  if (!isSupportedCorrespondent(resolvedCorrespondent)) {
    throw new Error('Correspondent PawaPay non supporte');
  }
  return pawapay.initiateDeposit({
    phoneNumber,
    amount: Math.round(Number(amount)),
    orderId,
    userId,
    paymentMethod,
    correspondent: resolvedCorrespondent,
  });
};

/**
 * Get deposit status via PawaPay.
 */
const getDepositStatus = (depositId) => pawapay.getDepositStatus(depositId);

/**
 * Initiate a refund via PawaPay.
 * amount must be a positive integer (XAF).
 */
const initiateProviderRefund = async ({ payment, amount, reason }) => {
  if (!payment.providerTransactionId) {
    throw new Error('providerTransactionId manquant pour le remboursement');
  }

  const response = await pawapay.initiateRefund({
    depositId: payment.providerTransactionId,
    amount: Math.round(Number(amount)),
    currency: 'XAF',
    metadata: {
      paymentId: payment.id,
      orderId: payment.orderId || '',
      reason: reason || '',
    },
  });

  return { provider: 'pawapay', response };
};

module.exports = {
  SUPPORTED_METHODS,
  PAWAPAY_CORRESPONDENTS,
  isSupportedPaymentMethod,
  isSupportedCorrespondent,
  normalizeCorrespondent,
  initiateDeposit,
  getDepositStatus,
  initiateProviderRefund,
};

