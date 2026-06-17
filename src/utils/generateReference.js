'use strict';

const crypto = require('crypto');

const DEFAULT_PREFIX = 'M';
const DEFAULT_PAYMENT_PREFIX = 'PAY';
const PREFIX_MAX_LENGTH = 12;
const PREFIX_PATTERN = /^[A-Z0-9_]+$/;

const normalizePrefix = (prefix, fallback = DEFAULT_PREFIX) => {
  const normalized = String(prefix || fallback).trim().toUpperCase();

  if (!normalized || normalized.length > PREFIX_MAX_LENGTH || !PREFIX_PATTERN.test(normalized)) {
    return fallback;
  }

  return normalized;
};

const randomHex = (bytes = 6) => crypto.randomBytes(bytes).toString('hex').toUpperCase();

/**
 * Génère une référence unique pour les transactions
 * Format: PREFIX-TIMESTAMP-RANDOM
 * Exemple: PAY-1704104400000-A1B2C3D4E5F6
 */
const generatePaymentReference = (prefix = DEFAULT_PAYMENT_PREFIX) => {
  const timestamp = Date.now();
  return `${normalizePrefix(prefix, DEFAULT_PAYMENT_PREFIX)}-${timestamp}-${randomHex()}`;
};

/**
 * Génère un depositId compatible PawaPay
 * PawaPay requiert un identifiant de longueur 36 (UUID v4).
 */
const generateDepositId = () => crypto.randomUUID();

/**
 * Génère un identifiant client déterministe à partir du userId.
 * Ne pas utiliser comme identifiant de transaction PawaPay :
 * les transactions doivent utiliser generateDepositId().
 */
const generateCorrespondentId = (userId) => {
  if (!userId) {
    throw new Error('userId is required to generate correspondentId');
  }

  const hash = crypto.createHash('sha256').update(String(userId)).digest('hex').substring(0, 12);
  return `customer_${hash}`;
};

const generateReference = (prefix = DEFAULT_PREFIX) => {
  return `${normalizePrefix(prefix)}-${Date.now()}-${randomHex()}`;
};

module.exports = Object.freeze({
  generatePaymentReference,
  generateDepositId,
  generateCorrespondentId,
  generateReference,
});

