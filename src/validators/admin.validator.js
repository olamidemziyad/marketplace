'use strict';


const Joi = require('joi');
const { validateWithJoi } = require('./common');
const {
  SELLER_STATUS,
  ORDER_STATUS,
  PAYMENT_STATUS,
  PAYMENT_METHODS,
  PAYOUT_STATUS,
  ROLES,
} = require('../utils/constants');


const sellerProfileIdParam = Joi.object({
  sellerProfileId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.guid':  'sellerProfileId doit être un UUID valide',
    'any.required': 'sellerProfileId est obligatoire',
  }),
});


const reviewSellerBody = Joi.object({
  action: Joi.string().valid('approve', 'reject').required().messages({
    'any.only':     'action doit être approve ou reject',
    'any.required': 'action est obligatoire',
  }),
});


const getAllOrdersQuery = Joi.object({
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string()
    .valid(...Object.values(ORDER_STATUS))
    .optional()
    .messages({
      'any.only': `status doit être l'une des valeurs : ${Object.values(ORDER_STATUS).join(', ')}`,
    }),
});

const getAllPaymentsQuery = Joi.object({
  page:  Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string()
    .valid(...Object.values(PAYMENT_STATUS))
    .optional()
    .messages({
      'any.only': `status doit être l'une des valeurs : ${Object.values(PAYMENT_STATUS).join(', ')}`,
    }),
  paymentMethod: Joi.string()
    .valid(...Object.values(PAYMENT_METHODS))
    .optional()
    .messages({
      'any.only': `paymentMethod doit être l'une des valeurs : ${Object.values(PAYMENT_METHODS).join(', ')}`,
    }),
});

const getAllPayoutsQuery = Joi.object({
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string()
    .valid(...Object.values(PAYOUT_STATUS))
    .optional()
    .messages({
      'any.only': `status doit être l'une des valeurs : ${Object.values(PAYOUT_STATUS).join(', ')}`,
    }),
});

const getAllUsersQuery = Joi.object({
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
  role: Joi.string()
    .valid(...Object.values(ROLES))
    .optional()
    .messages({
      'any.only': `role doit être l'une des valeurs : ${Object.values(ROLES).join(', ')}`,
    }),
  search: Joi.string().max(200).allow('', null).optional().messages({
    'string.max': 'search ne peut pas dépasser 200 caractères',
  }),
});

// middlewares prêts à l'emploi via validateWithJoi.
// admin.routes.js n'a plus besoin d'appeler validateWithJoi lui-même.

module.exports = {
  validateReviewSeller:  validateWithJoi({ params: sellerProfileIdParam, body: reviewSellerBody }),
  validateGetAllOrders:  validateWithJoi({ query: getAllOrdersQuery }),
  validateGetAllPayments:validateWithJoi({ query: getAllPaymentsQuery }),
  validateGetAllPayouts: validateWithJoi({ query: getAllPayoutsQuery }),
  validateGetAllUsers:   validateWithJoi({ query: getAllUsersQuery }),
};