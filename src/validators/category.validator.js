'use strict';


const Joi = require('joi');
const { validateWithJoi, requireAtLeastOneField } = require('./common');


/** UUID v4 strict */
const uuidSchema = Joi.string().uuid({ version: 'uuidv4' });

/** Slug : minuscules, chiffres, tirets — jamais en début/fin */
const slugSchema = Joi.string()
  .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120)
  .messages({
    'string.pattern.base': 'Le slug doit être en minuscules avec des tirets (ex: electronique-phone)',
    'string.max':          'Le slug ne peut pas dépasser 120 caractères',
  });


const idParamSchema = Joi.object({
  id: uuidSchema.required().messages({
    'string.guid':  "L'ID doit être un UUID v4 valide",
    'any.required': "L'ID est requis",
  }),
});

const slugParamSchema = Joi.object({
  slug: Joi.string()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120)
    .required()
    .messages({
      'string.empty':        'Le slug est requis',
      'any.required':        'Le slug est requis',
      'string.pattern.base': 'Le slug doit être en minuscules avec des tirets',
      'string.max':          'Le slug ne peut pas dépasser 120 caractères',
    }),
});


const getAllQuerySchema = Joi.object({
  page:  Joi.number().integer().min(1).default(1).messages({
    'number.base':    'La page doit être un entier positif',
    'number.integer': 'La page doit être un entier',
    'number.min':     'La page doit être supérieure ou égale à 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.base': 'La limite doit être un entier',
    'number.min':  'La limite doit être au moins 1',
    'number.max':  'La limite ne peut pas dépasser 100',
  }),
  search: Joi.string().trim().max(100).allow('').optional(),
  isActive: Joi.string().valid('true', 'false').optional().messages({
    'any.only': 'isActive doit être "true" ou "false"',
  }),
  // Accepte un UUID v4 valide OU la chaîne littérale 'null' (catégories racines)
  parentId: Joi.alternatives()
    .try(uuidSchema, Joi.string().valid('null'))
    .optional()
    .messages({
      'alternatives.match': "parentId doit être un UUID v4 valide ou 'null'",
    }),
  includeSubcategories: Joi.string().valid('true', 'false').default('true').optional().messages({
    'any.only': 'includeSubcategories doit être "true" ou "false"',
  }),
});


/**
 * POST /categories
 * slug optionnel — auto-généré par le hook beforeValidate du model si absent
 */
const createBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Le nom est requis',
    'any.required': 'Le nom est requis',
    'string.min':   'Le nom doit contenir au moins 2 caractères',
    'string.max':   'Le nom ne peut pas dépasser 100 caractères',
  }),
  slug: slugSchema.optional(),
  description: Joi.string().max(1000).allow('', null).optional().messages({
    'string.max': 'La description ne peut pas dépasser 1000 caractères',
  }),
  parentId: uuidSchema.allow(null).optional().messages({
    'string.guid': "L'ID parent doit être un UUID v4 valide",
  }),
  imageUrl: Joi.string().uri({ scheme: ['http', 'https'] }).allow('', null).optional().messages({
    'string.uri': "L'URL de l'image doit être une URL valide (http/https)",
  }),
  metadata: Joi.object().unknown(true).allow(null).optional().messages({
    'object.base': 'Les métadonnées doivent être un objet JSON',
  }),
  isActive: Joi.boolean().optional().messages({
    'boolean.base': 'isActive doit être un booléen',
  }),
});

/**
 * PATCH /categories/:id
 * Tous les champs optionnels — au moins un requis (requireAtLeastOneField)
 */
const updateBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional().messages({
    'string.min': 'Le nom doit contenir au moins 2 caractères',
    'string.max': 'Le nom ne peut pas dépasser 100 caractères',
  }),
  slug: slugSchema.optional(),
  description: Joi.string().max(1000).allow('', null).optional().messages({
    'string.max': 'La description ne peut pas dépasser 1000 caractères',
  }),
  parentId: uuidSchema.allow(null).optional().messages({
    'string.guid': "L'ID parent doit être un UUID v4 valide",
  }),
  imageUrl: Joi.string().uri({ scheme: ['http', 'https'] }).allow('', null).optional().messages({
    'string.uri': "L'URL de l'image doit être une URL valide (http/https)",
  }),
  metadata: Joi.object().unknown(true).allow(null).optional().messages({
    'object.base': 'Les métadonnées doivent être un objet JSON',
  }),
  isActive: Joi.boolean().optional().messages({
    'boolean.base': 'isActive doit être un booléen',
  }),
})
  .custom(requireAtLeastOneField)
  .messages({ 'object.min': 'Au moins un champ doit être fourni pour la mise à jour' });

// qui utilisait Object.assign(req.params, value) — faille sur objets read-only.
// Les résultats sont maintenant sur req.validatedParams / req.validatedQuery.

module.exports = {
  // POST /categories
  validateCreate: validateWithJoi({ body: createBodySchema }),

  // PATCH /categories/:id
  validateUpdate: validateWithJoi({ params: idParamSchema, body: updateBodySchema }),

  // GET /categories/:id
  validateGetById: validateWithJoi({ params: idParamSchema }),

  // GET /categories/slug/:slug
  validateGetBySlug: validateWithJoi({ params: slugParamSchema }),

  // GET /categories
  validateGetAll: validateWithJoi({ query: getAllQuerySchema }),

  // DELETE /categories/:id
  validateDelete: validateWithJoi({ params: idParamSchema }),
};