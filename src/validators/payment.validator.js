'use strict';


const Joi         = require('joi');
const apiResponse = require('../utils/apiResponse');
const crypto = require('crypto');
const { normalizeCameroonPhone } = require('../utils/cameroonPhone');
const { validateWithJoi } = require('./common');
const { PAYMENT_METHODS, PAWAPAY_CORRESPONDENTS } = require('../utils/constants');


const initiatePaymentSchema = Joi.object({
  orderId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID de commande est requis",
    'any.required': "L'ID de commande est requis",
    'string.guid':  "L'ID de commande doit être un UUID valide",
  }),
  paymentMethod: Joi.string().valid(PAYMENT_METHODS.PAWAPAY).required().messages({
    'string.empty': 'La méthode de paiement est requise',
    'any.required': 'La méthode de paiement est requise',
    'any.only':     'Méthode de paiement invalide (pawapay)',
  }),
  correspondent: Joi.string().trim().required().messages({
    'string.empty': 'Le correspondant PawaPay est requis',
    'any.required': 'Le correspondant PawaPay est requis',
  }),
  phoneNumber: Joi.string().trim().required().messages({
    'string.empty': 'Le numéro de téléphone est requis',
    'any.required': 'Le numéro de téléphone est requis',
  }),
}).custom((value, helpers) => {
  const normalizedPhone = normalizeCameroonPhone(value.phoneNumber);

  if (!normalizedPhone) {
    return helpers.message('Numéro invalide. Formats acceptés : +2376XXXXXXXX, 2376XXXXXXXX ou 6XXXXXXXX');
  }

  const normalizedCorrespondent = String(value.correspondent || '').toUpperCase().trim();
  if (!PAWAPAY_CORRESPONDENTS.includes(normalizedCorrespondent)) {
    return helpers.message('Correspondent PawaPay non supporté');
  }

  value.phoneNumber   = normalizedPhone;
  value.correspondent = normalizedCorrespondent;
  return value;
});

// stripUnknown: true — supprime les champs inconnus (sécurité)


const idParamSchema = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID doit être un UUID valide",
    'any.required': "L'ID doit être un UUID valide",
    'string.guid':  "L'ID doit être un UUID valide",
  }),
});


const getUserPaymentsQuerySchema = Joi.object({
  page:  Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  status: Joi.string()
    .valid('pending', 'processing', 'success', 'failed', 'cancelled', 'refunded')
    .optional().messages({ 'any.only': 'Statut invalide' }),
  paymentMethod: Joi.string().valid(PAYMENT_METHODS.PAWAPAY).optional(),
});


const getAllPaymentsQuerySchema = Joi.object({
  page:  Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(200).optional(),
  status: Joi.string()
    .valid('pending', 'processing', 'success', 'failed', 'cancelled', 'refunded')
    .optional().messages({ 'any.only': 'Statut invalide' }),
  paymentMethod: Joi.string().valid(PAYMENT_METHODS.PAWAPAY).optional(),
  startDate: Joi.date().iso().optional().messages({
    'date.format': 'Format de date invalide (ISO 8601 requis)',
  }),
  endDate: Joi.date().iso().optional().messages({
    'date.format': 'Format de date invalide (ISO 8601 requis)',
  }),
});

//  PawaPay signe les webhooks avec HMAC-SHA256

const validateWebhookSignature = (req, res, next) => {
  try {
    const secret    = process.env.PAWAPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-pawapay-signature'];

    // Si pas de secret configuré → logguer et laisser passer (dev mode)
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        return apiResponse.error(res, 'Webhook secret non configuré', 401);
      }
      return next();
    }

    if (!signature) {
      return apiResponse.error(res, 'Signature webhook manquante', 401);
    }

    // Vérification HMAC-SHA256
    const rawBody  = JSON.stringify(req.body);
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expected,  'hex')
    );

    if (!isValid) {
      return apiResponse.error(res, 'Signature webhook invalide', 401);
    }

    return next();
  } catch (error) {
    return apiResponse.error(res, 'Erreur vérification signature webhook', 401);
  }
};


module.exports = {
  validateInitiate:         validateWithJoi({ body: initiatePaymentSchema }),
  validateId:               validateWithJoi({ params: idParamSchema }),
  validateGetUserPayments:  validateWithJoi({ query: getUserPaymentsQuerySchema }),
  validateGetAllPayments:   validateWithJoi({ query: getAllPaymentsQuerySchema }),
  validateWebhookSignature, // middleware direct, pas besoin de validateWithJoi
};