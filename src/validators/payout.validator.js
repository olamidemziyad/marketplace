'use strict';

//      stripUnknown appliqué directement sur le schéma

const Joi                          = require('joi');
const { validateWithJoi }          = require('./common');
const { joiCameroonPhone }         = require('../utils/cameroonPhone');
const { PAYMENT_METHODS, PAWAPAY_CORRESPONDENTS } = require('../utils/constants');

const payoutRequestSchema = Joi.object({
  paymentMethod: Joi.string()
    .valid(PAYMENT_METHODS.PAWAPAY)
    .required()
    .messages({
      'any.only':     'Méthode de paiement non supportée (pawapay)',
      'any.required': 'Le mode de paiement est requis',
    }),

  correspondent: Joi.string()
    .trim()
    .required()
    .custom((value, helpers) => {
      const normalized = String(value || '').toUpperCase().trim();
      if (!PAWAPAY_CORRESPONDENTS.includes(normalized)) {
        return helpers.message('Correspondent PawaPay non supporté');
      }
      return normalized;
    })
    .messages({
      'string.empty': 'Le correspondant PawaPay est requis',
      'any.required': 'Le correspondant PawaPay est requis',
    }),

  // normalise automatiquement en E.164 (ex: 6XXXXXXXX → 2376XXXXXXXX)
  phoneNumber: joiCameroonPhone().required(),

}).options({ stripUnknown: true });


module.exports = {
  validatePayoutRequest: validateWithJoi({ body: payoutRequestSchema }),
};