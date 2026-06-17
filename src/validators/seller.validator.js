'use strict';

const Joi = require('joi');
const { validateWithJoi } = require('./common');

const kycSchema = Joi.object({
  cniNumber: Joi.string().trim().min(5).max(50).optional().messages({
    'string.base':  'Le numéro de CNI doit être une chaîne de caractères',
    'string.empty': 'Le numéro de CNI ne peut pas être vide',
    'string.min':   'Le numéro de CNI doit contenir au moins {#limit} caractères',
    'string.max':   'Le numéro de CNI ne peut dépasser {#limit} caractères',
  }),

  rccm: Joi.string().trim().max(100).allow(null, '').optional().messages({
    'string.base': 'Le RCCM doit être une chaîne de caractères',
    'string.max':  'Le RCCM ne peut dépasser {#limit} caractères',
  }),
}).options({ stripUnknown: true });

const validateUpdateKyc = () => validateWithJoi({ body: kycSchema });

module.exports = {
  validateUpdateKyc,
};