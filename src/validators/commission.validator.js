'use strict';


const Joi                 = require('joi');
const { validateWithJoi } = require('./common');


const uuidSchema = Joi.string().uuid({ version: 'uuidv4' });

const commissionStatusSchema = Joi.string()
  .valid('accrued', 'settled', 'reversed')
  .optional()
  .messages({
    'any.only': "status doit être 'accrued', 'settled' ou 'reversed'",
  });


const commissionIdParamSchema = Joi.object({
  commissionId: uuidSchema.required().messages({
    'string.guid':  'commissionId doit être un UUID valide',
    'any.required': 'commissionId est requis',
  }),
});


// GET /commissions/me — seller
const getMyCommissionsQuerySchema = Joi.object({
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(20),
  status: commissionStatusSchema,
});

// GET /commissions/admin — admin
const getAllCommissionsQuerySchema = Joi.object({
  page:     Joi.number().integer().min(1).default(1),
  limit:    Joi.number().integer().min(1).max(100).default(20),
  status:   commissionStatusSchema,
  sellerId: uuidSchema.optional().messages({
    'string.guid': 'sellerId doit être un UUID valide',
  }),
});

//   1. Réimplémentaient leur propre format d'erreur (incohérent avec apiResponse)
//   3. Ne passaient pas par JOI_OPTIONS centralisé (stripUnknown, abortEarly)

module.exports = {
  // GET /commissions/me/:commissionId + /commissions/admin/:commissionId
  validateCommissionId: validateWithJoi({ params: commissionIdParamSchema }),

  // GET /commissions/me
  validateGetMyCommissions: validateWithJoi({ query: getMyCommissionsQuerySchema }),

  // GET /commissions/admin
  validateGetAllCommissions: validateWithJoi({ query: getAllCommissionsQuerySchema }),
};