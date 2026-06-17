'use strict';


const axios  = require('axios');
const crypto = require('crypto');
const { generateDepositId }      = require('../utils/generateReference');
const { PAWAPAY_CORRESPONDENTS } = require('../utils/constants');
const logger                     = require('../utils/logger');


const PAWAPAY_API_TOKEN    = process.env.PAWAPAY_API_TOKEN;
const PAWAPAY_BASE_URL     = process.env.PAWAPAY_BASE_URL || 'https://api.sandbox.pawapay.io';
const PAWAPAY_WEBHOOK_SECRET = process.env.PAWAPAY_WEBHOOK_SECRET;

// Avant : l'absence du token n'était détectée qu'au premier appel de paiement
// Maintenant : détectée au démarrage du serveur avec un message clair
if (!PAWAPAY_API_TOKEN) {
  throw new Error('PAWAPAY_API_TOKEN is not defined in environment variables');
}

// Sans ce secret, verifyWebhookSignature() accepte tous les webhooks
// (comportement de fallback acceptable en dev, dangereux en prod)
if (!PAWAPAY_WEBHOOK_SECRET) {
  logger.warn('pawapay.webhook_secret.missing', {
    message:
      process.env.NODE_ENV === 'production'
        ? 'PAWAPAY_WEBHOOK_SECRET absent en production — tous les webhooks sont acceptés sans vérification HMAC'
        : 'PAWAPAY_WEBHOOK_SECRET non défini — vérification de signature désactivée (dev uniquement)',
  });
}

// Normalise le header Authorization
const AUTH_HEADER = PAWAPAY_API_TOKEN.startsWith('Bearer ')
  ? PAWAPAY_API_TOKEN
  : `Bearer ${PAWAPAY_API_TOKEN}`;


const pawapay = axios.create({
  baseURL: PAWAPAY_BASE_URL,
  headers: {
    Authorization:  AUTH_HEADER,
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});


const normalizeCorrespondent = (value) => String(value || '').toUpperCase().trim();

const resolveCorrespondent = (value) => {
  const normalized = normalizeCorrespondent(value);
  if (!PAWAPAY_CORRESPONDENTS.includes(normalized)) {
    throw new Error(`Correspondent PawaPay non supporté : ${normalized}`);
  }
  return normalized;
};

const normalizePhone = (phone) => String(phone || '').replace(/\D/g, '');

/**
 * PawaPay limite statementDescription à 22 caractères
 * (alphanumérique + espace uniquement).
 */
const toStatementDescription = (prefix, value) => {
  const safePrefix = String(prefix || '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 6);
  const safeValue = String(value || '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
  const base = safePrefix ? `${safePrefix} ${safeValue}`.trim() : safeValue;
  return (base || 'PAYMENT').slice(0, 22);
};

const mapPawapayStatus = (providerStatus) => {
  const status = String(providerStatus || '').toUpperCase();
  if (['SUCCESSFUL', 'SUCCESS', 'COMPLETED'].includes(status))               return 'success';
  if (['FAILED', 'REJECTED', 'CANCELLED'].includes(status))                  return 'failed';
  if (['PENDING', 'PROCESSING', 'ACCEPTED', 'SUBMITTED', 'ENQUEUED'].includes(status)) return 'processing';
  return 'pending';
};

const mapRefundStatus = (providerStatus) => {
  const status = String(providerStatus || '').toUpperCase();
  if (['COMPLETED', 'SUCCESS', 'SUCCESSFUL'].includes(status))               return 'success';
  if (['REJECTED', 'FAILED', 'CANCELLED'].includes(status))                  return 'failed';
  if (['ACCEPTED', 'ENQUEUED', 'PROCESSING', 'PENDING', 'DUPLICATE_IGNORED'].includes(status)) return 'processing';
  return 'pending';
};

const getReadableFailureReason = (code) => {
  const key = String(code || '').toUpperCase();
  const reasons = {
    INSUFFICIENT_BALANCE:  'Solde insuffisant',
    PAYER_NOT_FOUND:       'Numéro introuvable',
    PAYER_LIMIT_REACHED:   'Limite de transaction atteinte',
    AUTHENTICATION_FAILED: 'Authentification opérateur échouée',
    EXPIRED:               'Transaction expirée',
    TIMEOUT:               'Délai dépassé',
  };
  return reasons[key] || code || 'Erreur de paiement';
};

const mapMetadataForV2 = (metadata = {}) =>
  Object.entries(metadata)
    .filter(([, value]) => value !== undefined && value !== null && String(value) !== '')
    .map(([key, value]) => ({ [key]: String(value) }));


const extractDepositPayload = (data, depositId) => {
  if (!data) return null;
  if (Array.isArray(data))          return data.find((i) => i?.depositId === depositId) || data[0] || null;
  if (Array.isArray(data.data))     return data.data.find((i) => i?.depositId === depositId) || data.data[0] || null;
  if (Array.isArray(data.deposits)) return data.deposits.find((i) => i?.depositId === depositId) || data.deposits[0] || null;
  if (data.deposit)                 return data.deposit;
  return data;
};


const initiateDeposit = async ({ phoneNumber, amount, orderId, userId, correspondent }) => {
  try {
    const depositId             = generateDepositId();
    const resolvedCorrespondent = resolveCorrespondent(correspondent);

    const payload = {
      depositId,
      amount:               Math.round(Number(amount)).toString(),
      currency:             'XAF',
      correspondent:        resolvedCorrespondent,
      payer:                { type: 'MSISDN', address: { value: normalizePhone(phoneNumber) } },
      customerTimestamp:    new Date().toISOString(),
      statementDescription: toStatementDescription('CMD', orderId),
      metadata: [
        { fieldName: 'orderId', fieldValue: String(orderId) },
        { fieldName: 'userId',  fieldValue: String(userId)  },
      ],
    };

    logger.info('pawapay.deposit.initiate', {
      depositId,
      correspondent: resolvedCorrespondent,
      amount,
    });

    const { data } = await pawapay.post('/deposits', payload);

    return { success: true, depositId, status: data.status, data };

  } catch (err) {
    logger.error('pawapay.deposit.failed', {
      error:   err.response?.data?.message || err.message,
      details: err.response?.data || null,
    });
    return { success: false, error: err.response?.data?.message || err.message };
  }
};


const getDepositStatus = async (depositId) => {
  try {
    const { data }        = await pawapay.get(`/deposits/${depositId}`);
    const payload         = extractDepositPayload(data, depositId);
    const providerStatus  = payload?.status || payload?.resultStatus || data?.status || data?.resultStatus || null;

    return {
      success:        true,
      providerStatus,
      status:         providerStatus,
      internalStatus: mapPawapayStatus(providerStatus),
      data:           payload || data,
    };
  } catch (err) {
    return {
      success: false,
      error:   err.response?.data?.message || err.message,
      details: err.response?.data || null,
    };
  }
};


const initiatePayout = async ({ phoneNumber, amount, payoutId, sellerId, correspondent }) => {
  try {
    if (!payoutId) throw new Error('payoutId manquant');

    const resolvedCorrespondent = resolveCorrespondent(correspondent);
    const payload = {
      payoutId,
      amount:               Math.round(Number(amount)).toString(),
      currency:             'XAF',
      correspondent:        resolvedCorrespondent,
      recipient:            { type: 'MSISDN', address: { value: normalizePhone(phoneNumber) } },
      customerTimestamp:    new Date().toISOString(),
      statementDescription: toStatementDescription('PAYOUT', payoutId),
      metadata: [
        { fieldName: 'sellerId', fieldValue: String(sellerId || '') },
      ],
    };

    const { data }       = await pawapay.post('/payouts', payload);
    const providerStatus = data?.status || null;

    return {
      success:        true,
      payoutId,
      providerStatus,
      internalStatus: mapPawapayStatus(providerStatus),
      data,
    };
  } catch (err) {
    return {
      success: false,
      error:   err.response?.data?.message || err.message,
      details: err.response?.data || null,
    };
  }
};


const getPayoutStatus = async (payoutId) => {
  try {
    const { data }       = await pawapay.get(`/payouts/${payoutId}`);
    const providerStatus = data?.status || null;

    return {
      success:        true,
      providerStatus,
      internalStatus: mapPawapayStatus(providerStatus),
      data,
    };
  } catch (err) {
    return {
      success: false,
      error:   err.response?.data?.message || err.message,
      details: err.response?.data || null,
    };
  }
};


const initiateRefund = async ({ refundId, depositId, amount, currency = 'XAF', metadata = {} }) => {
  try {
    if (!depositId) throw new Error('depositId manquant');

    const resolvedRefundId = refundId || crypto.randomUUID();
    const payload = {
      refundId:  resolvedRefundId,
      depositId,
      amount:    amount ? Math.round(Number(amount)) : undefined,
      currency:  amount ? currency : undefined,
      metadata:  mapMetadataForV2(metadata),
    };

    // Supprimer les clés undefined avant envoi
    const sanitizedPayload = Object.fromEntries(
      Object.entries(payload).filter(([, v]) => v !== undefined)
    );

    const { data }       = await pawapay.post('/v2/refunds', sanitizedPayload);
    const providerStatus = data?.status || 'ACCEPTED';

    return {
      success:        true,
      refundId:       resolvedRefundId,
      providerStatus,
      internalStatus: mapRefundStatus(providerStatus),
      data,
    };
  } catch (err) {
    const details = err.response?.data || null;
    const error   =
      details?.failureReason?.failureMessage ||
      details?.rejectionReason?.rejectionMessage ||
      details?.message ||
      err.message;

    return { success: false, error, details };
  }
};


const getRefundStatus = async (refundId) => {
  try {
    const { data }       = await pawapay.get(`/v2/refunds/${refundId}`);
    const payload        = data?.data || null;
    const providerStatus = payload?.status || null;

    return {
      success:        data?.status === 'FOUND',
      providerStatus,
      internalStatus: mapRefundStatus(providerStatus),
      data,
    };
  } catch (err) {
    return {
      success: false,
      error:   err.response?.data?.message || err.message,
      details: err.response?.data || null,
    };
  }
};


/**
 * au chargement du module (ci-dessus). Le comportement permissif est conservé
 * en dev pour faciliter les tests, mais le warn en prod rend la situation visible.
 *
 * @param {Buffer|string} payload   - Body brut du webhook (express.raw())
 * @param {string}        signature - Header x-pawapay-signature
 * @returns {boolean}
 */
const verifyWebhookSignature = (payload, signature) => {
  if (!PAWAPAY_WEBHOOK_SECRET) return true;

  const expected     = crypto.createHmac('sha256', PAWAPAY_WEBHOOK_SECRET).update(payload).digest('hex');
  const signatureBuf = Buffer.from(signature || '');
  const expectedBuf  = Buffer.from(expected);

  if (signatureBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(signatureBuf, expectedBuf);
};


module.exports = {
  initiateDeposit,
  getDepositStatus,
  initiatePayout,
  getPayoutStatus,
  initiateRefund,
  getRefundStatus,
  mapPawapayStatus,
  mapRefundStatus,
  getReadableFailureReason,
  verifyWebhookSignature,
};