'use strict';

//      validateWithJoi l'applique déjà via common.js

const Joi                 = require('joi');
const { validateWithJoi } = require('./common');

//  createReturnRequest 

const createReturnSchema = Joi.object({
  orderId: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.uuid':  'orderId doit être un UUID valide',
      'any.required': 'orderId est requis',
    }),
  orderItemId: Joi.string()
    .uuid()
    .optional()
    .messages({
      'string.uuid': 'orderItemId doit être un UUID valide',
    }),
  reason: Joi.string()
    .trim()
    .min(5)
    .max(1000)
    .required()
    .messages({
      'string.min':   'Le motif doit contenir au moins 5 caractères',
      'string.max':   'Le motif ne peut pas dépasser 1000 caractères',
      'any.required': 'Le motif du retour est requis',
    }),
  metadata: Joi.object()
    .optional()
    .messages({
      'object.base': 'metadata doit être un objet',
    }),
});

//  reviewReturn

const reviewReturnSchema = Joi.object({
  action: Joi.string()
    .valid('approve', 'reject')
    .required()
    .messages({
      'any.only':     'action doit être approve ou reject',
      'any.required': 'action est requise',
    }),
  rejectionReason: Joi.when('action', {
    is:        'reject',
    then:      Joi.string().trim().min(3).max(500).required().messages({
      'string.min':   'La raison du rejet doit contenir au moins 3 caractères',
      'string.max':   'La raison du rejet ne peut pas dépasser 500 caractères',
      'any.required': 'rejectionReason est requis pour un rejet',
    }),
    otherwise: Joi.forbidden(),
  }),
});

//  resolveReturn 

const resolveReturnSchema = Joi.object({
  resolution: Joi.string()
    .trim()
    .min(3)
    .max(1000)
    .required()
    .messages({
      'string.min':   'La résolution doit contenir au moins 3 caractères',
      'string.max':   'La résolution ne peut pas dépasser 1000 caractères',
      'any.required': 'resolution est requise',
    }),
  status: Joi.string()
    .valid('completed', 'cancelled')
    .optional()
    .messages({
      'any.only': 'status doit être completed ou cancelled',
    }),
});

//  listReturns (query params) 

const listReturnsQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .optional()
    .messages({
      'number.min': 'page doit être supérieur à 0',
    }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .optional()
    .messages({
      'number.max': 'limit ne peut pas dépasser 100',
    }),
  status: Joi.string()
    .valid('requested', 'approved', 'rejected', 'completed', 'cancelled')
    .optional()
    .messages({
      'any.only': 'status invalide',
    }),
});

//  Exports 

module.exports = {
  validateCreateReturn:    validateWithJoi({ body:  createReturnSchema }),
  validateReviewReturn:    validateWithJoi({ body:  reviewReturnSchema }),
  validateResolveReturn:   validateWithJoi({ body:  resolveReturnSchema }),
  validateListReturnsQuery:validateWithJoi({ query: listReturnsQuerySchema }),
};