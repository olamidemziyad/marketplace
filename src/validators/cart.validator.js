'use strict';


const Joi                 = require('joi');
const { validateWithJoi } = require('./common');


const addToCartSchema = Joi.object({
  productId: Joi.string()
    .uuid({ version: 'uuidv4' })
    .required()
    .messages({
      'string.empty': 'productId est requis',
      'any.required': 'productId est requis',
      'string.guid':  'productId doit être un UUID valide',
    }),

  quantity: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(1)
    .messages({
      'number.base':    'La quantité doit être un nombre',
      'number.min':     'La quantité doit être >= 1',
      'number.max':     'La quantité doit être <= 100',
      'number.integer': 'La quantité doit être un entier',
    }),
});

const updateCartItemSchema = Joi.object({
  // quantity = 0 autorisé : le controller le traite comme une suppression.
  // Permet au frontend d'utiliser un seul endpoint pour update ET delete.
  quantity: Joi.number()
    .integer()
    .min(0)
    .max(100)
    .required()
    .messages({
      'number.base':    'La quantité doit être un nombre',
      'number.min':     'La quantité doit être >= 0',
      'number.max':     'La quantité doit être <= 100',
      'number.integer': 'La quantité doit être un entier',
      'any.required':   'La quantité est requise',
    }),
});

// Schéma réutilisable pour les params avec itemId
const itemIdParamSchema = Joi.object({
  itemId: Joi.string()
    .uuid({ version: 'uuidv4' })
    .required()
    .messages({
      'string.empty': 'itemId est requis',
      'any.required': 'itemId est requis',
      'string.guid':  'itemId doit être un UUID valide',
    }),
});

// obligeant les routes à appeler cartValidator.validateAddToCart().
// cartValidator.validateAddToCart (sans parenthèses dans les routes).
// Note : stripUnknown est déjà appliqué globalement via JOI_OPTIONS dans
// validators/common.js — les .options({ stripUnknown: true }) locaux
// sont redondants et supprimés.

module.exports = {
  validateAddToCart: validateWithJoi({ body: addToCartSchema }),

  validateUpdateCartItem: validateWithJoi({
    params: itemIdParamSchema,
    body:   updateCartItemSchema,
  }),

  validateRemoveFromCart: validateWithJoi({ params: itemIdParamSchema }),
};