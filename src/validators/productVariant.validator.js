'use strict';


const Joi = require('joi');
const { validateWithJoi, requireAtLeastOneField } = require('./common');

// CRÉATION DE ZÉRO : ce fichier n'existait pas
// Les routes variant n'avaient aucune validation — un seller pouvait envoyer
// { stock: -999, additionalPrice: -999999, optionName: "" } sans erreur


// Helpers réutilisables

const productIdParam = Joi.object({
  productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID du produit est requis",
    'any.required': "L'ID du produit est requis",
    'string.guid':  "L'ID du produit doit être un UUID valide",
  }),
});

const variantIdParam = Joi.object({
  productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID du produit est requis",
    'any.required': "L'ID du produit est requis",
    'string.guid':  "L'ID du produit doit être un UUID valide",
  }),
  variantId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID du variant est requis",
    'any.required': "L'ID du variant est requis",
    'string.guid':  "L'ID du variant doit être un UUID valide",
  }),
});


// Body schemas

const createVariantBodySchema = Joi.object({
  optionName: Joi.string()
    .trim()
    .min(1)
    .max(80)
    .required()
    .messages({
      'string.empty': 'optionName est requis',
      'any.required': 'optionName est requis',
      'string.min':   'optionName doit contenir au moins 1 caractère',
      'string.max':   'optionName ne peut pas dépasser 80 caractères',
    }),

  optionValue: Joi.string()
    .trim()
    .min(1)
    .max(120)
    .required()
    .messages({
      'string.empty': 'optionValue est requis',
      'any.required': 'optionValue est requis',
      'string.min':   'optionValue doit contenir au moins 1 caractère',
      'string.max':   'optionValue ne peut pas dépasser 120 caractères',
    }),

  additionalPrice: Joi.number()
    .integer()
    .min(-9999999)
    .optional()
    .default(0)
    .messages({
      'number.base':    'Le prix additionnel doit être un nombre',
      'number.integer': 'Le prix additionnel doit être un entier',
      'number.min':     'Le prix additionnel est invalide',
    }),

  stock: Joi.number()
    .integer()
    .min(0)
    .max(1000000)
    .optional()
    .default(0)
    .messages({
      'number.base':    'Le stock doit être un nombre',
      'number.integer': 'Le stock doit être un entier',
      'number.min':     'Le stock doit être >= 0',
      'number.max':     'Le stock ne peut pas dépasser 1 000 000',
    }),

  sku: Joi.string()
    .trim()
    .max(80)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Le SKU ne peut pas dépasser 80 caractères',
    }),

  isActive: Joi.boolean()
    .optional()
    .default(true),

  metadata: Joi.object()
    .optional()
    .allow(null)
    .messages({
      'object.base': 'metadata doit être un objet JSON valide',
    }),

}).options({ stripUnknown: true });


const updateVariantBodySchema = Joi.object({
  optionName: Joi.string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .messages({
      'string.min': 'optionName doit contenir au moins 1 caractère',
      'string.max': 'optionName ne peut pas dépasser 80 caractères',
    }),

  optionValue: Joi.string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .messages({
      'string.min': 'optionValue doit contenir au moins 1 caractère',
      'string.max': 'optionValue ne peut pas dépasser 120 caractères',
    }),

  additionalPrice: Joi.number()
    .integer()
    .min(-9999999)
    .optional()
    .messages({
      'number.base':    'Le prix additionnel doit être un nombre',
      'number.integer': 'Le prix additionnel doit être un entier',
      'number.min':     'Le prix additionnel est invalide',
    }),

  stock: Joi.number()
    .integer()
    .min(0)
    .max(1000000)
    .optional()
    .messages({
      'number.base':    'Le stock doit être un nombre',
      'number.integer': 'Le stock doit être un entier',
      'number.min':     'Le stock doit être >= 0',
      'number.max':     'Le stock ne peut pas dépasser 1 000 000',
    }),

  sku: Joi.string()
    .trim()
    .max(80)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Le SKU ne peut pas dépasser 80 caractères',
    }),

  isActive: Joi.boolean().optional(),

  metadata: Joi.object()
    .optional()
    .allow(null)
    .messages({
      'object.base': 'metadata doit être un objet JSON valide',
    }),

})
  .custom(requireAtLeastOneField)
  .options({ stripUnknown: true })
  .messages({
    'object.min': 'Aucun champ modifiable fourni',
  });


// Exports — utilisés directement dans les routes (sans ())
// même pattern que product.validator.js

module.exports = {
  // GET / — lister les variants d'un produit (public)
  validateListVariants: validateWithJoi({ params: productIdParam }),

  // POST / — créer un variant
  validateCreateVariant: validateWithJoi({
    params: productIdParam,
    body:   createVariantBodySchema,
  }),

  // PATCH /:variantId — mettre à jour un variant
  validateUpdateVariant: validateWithJoi({
    params: variantIdParam,
    body:   updateVariantBodySchema,
  }),

  // DELETE /:variantId — supprimer un variant
  validateDeleteVariant: validateWithJoi({ params: variantIdParam }),
};