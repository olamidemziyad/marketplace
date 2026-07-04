'use strict';

const Joi             = require('joi');
const { validateWithJoi } = require('./common');

const createRefundSchema = Joi.object({
  paymentId: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.uuid':  'paymentId doit être un UUID valide',
      'any.required': 'paymentId est requis',
    }),
  reason: Joi.string()
    .trim()
    .max(500)
    .optional()
    .messages({
      'string.max': 'La raison ne peut pas dépasser 500 caractères',
    }),
  amount: Joi.number()
    .integer()
    .min(1)
    .optional()
    .messages({
      'number.base':    'Le montant doit être un nombre',
      'number.integer': 'Le montant doit être un entier',
      'number.min':     'Le montant doit être supérieur à 0',
    }),
}).options({ stripUnknown: true });

const listRefundsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  status: Joi.string().valid('requested', 'processing', 'refunded', 'failed').optional(),
  orderId: Joi.string().uuid().optional(),
  paymentId: Joi.string().uuid().optional(),
});

module.exports = {
  validateCreateRefund: validateWithJoi({ body: createRefundSchema }),
  validateListRefunds: validateWithJoi({ query: listRefundsQuerySchema }),
};