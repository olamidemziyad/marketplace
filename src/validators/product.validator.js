'use strict';


const Joi = require('joi');
const { validateWithJoi, requireAtLeastOneField } = require('./common');

// Sans ça, un seller peut envoyer { title, price, sellerId: "autre-uuid" }
// et même si le controller fait la whitelist, le champ parasite passe
// dans req.body si validateWithJoi a allowUnknown activé quelque part.

// Helpers réutilisables

const uuidField = (label) =>
  Joi.string()
    .uuid({ version: 'uuidv4' })
    .required()
    .messages({
      'string.empty': `${label} est requis`,
      'any.required': `${label} est requis`,
      'string.guid':  `${label} doit être un UUID valide`,
    });

const uuidFieldOptional = (label) =>
  Joi.string()
    .uuid({ version: 'uuidv4' })
    .optional()
    .messages({
      'string.guid': `${label} doit être un UUID valide`,
    });

// Params schemas

const productIdParamSchema = Joi.object({
  id: uuidField("L'ID du produit"),
});

// Query schemas

const listProductsQuerySchema = Joi.object({
  page:  Joi.number().integer().min(1).optional().messages({
    'number.min': 'page doit être un entier positif',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'limit doit être entre 1 et 100',
    'number.max': 'limit doit être entre 1 et 100',
  }),
  search: Joi.string().trim().max(100).optional().messages({
    'string.max': 'La recherche ne peut pas dépasser 100 caractères',
  }),
  categoryId: uuidFieldOptional('categoryId'),
  sellerId:   uuidFieldOptional('sellerId'),
  minPrice: Joi.number().integer().min(0).optional().messages({
    'number.min': 'minPrice doit être >= 0',
  }),
  maxPrice: Joi.number().integer().min(0).optional().messages({
    'number.min': 'maxPrice doit être >= 0',
  }),
  sortBy: Joi.string()
    .valid('createdAt', 'price', 'title')
    .optional()
    .messages({ 'any.only': 'sortBy invalide' }),
  sortOrder: Joi.string()
    .valid('ASC', 'DESC', 'asc', 'desc')
    .optional()
    .messages({ 'any.only': 'sortOrder invalide' }),
}).custom((value, helpers) => {
  // Validation croisée : minPrice ne peut pas dépasser maxPrice
  if (
    value.minPrice !== undefined &&
    value.maxPrice !== undefined &&
    value.minPrice > value.maxPrice
  ) {
    return helpers.error('any.invalid', {
      message: 'minPrice ne peut pas être supérieur à maxPrice',
    });
  }
  return value;
}).messages({
  'any.invalid': 'minPrice ne peut pas être supérieur à maxPrice',
});

// Schema pour getMyProducts (seller dashboard)
const myProductsQuerySchema = Joi.object({
  page:     Joi.number().integer().min(1).optional(),
  limit:    Joi.number().integer().min(1).max(100).optional(),
  isActive: Joi.boolean().optional(),
});

// Body schemas

const createProductBodySchema = Joi.object({
  title: Joi.string().trim().min(2).max(255).required().messages({
    'string.empty': 'Le titre est requis',
    'any.required': 'Le titre est requis',
    'string.min':   'Le titre doit contenir entre 2 et 255 caractères',
    'string.max':   'Le titre doit contenir entre 2 et 255 caractères',
  }),
  description: Joi.string().max(5000).optional().allow(null, '').messages({
    'string.max': 'La description ne peut pas dépasser 5000 caractères',
  }),
  price: Joi.number().integer().greater(0).required().messages({
    'number.base':    'Le prix est requis',
    'any.required':   'Le prix est requis',
    'number.greater': 'Le prix doit être > 0',
  }),
  stock: Joi.number().integer().min(0).max(1000000).optional().default(0).messages({
    'number.min': 'Le stock doit être >= 0',
    'number.max': 'Le stock ne peut pas dépasser 1 000 000',
  }),
  categoryId: uuidField('categoryId'),
  isActive: Joi.boolean().optional().default(true),
  // et le controller ne les verra jamais — double protection
}).options({ stripUnknown: true });

const updateProductBodySchema = Joi.object({
  title: Joi.string().trim().min(2).max(255).optional().messages({
    'string.min': 'Le titre doit contenir entre 2 et 255 caractères',
    'string.max': 'Le titre doit contenir entre 2 et 255 caractères',
  }),
  description: Joi.string().max(5000).optional().allow(null, '').messages({
    'string.max': 'La description ne peut pas dépasser 5000 caractères',
  }),
  price: Joi.number().integer().greater(0).optional().messages({
    'number.greater': 'Le prix doit être > 0',
  }),
  stock: Joi.number().integer().min(0).max(1000000).optional().messages({
    'number.min': 'Le stock doit être >= 0',
    'number.max': 'Le stock ne peut pas dépasser 1 000 000',
  }),
  categoryId: uuidFieldOptional('categoryId'),
  isActive:   Joi.boolean().optional(),
})
  .custom(requireAtLeastOneField)
  .options({ stripUnknown: true })
  .messages({
    'object.min': 'Aucun champ modifiable fourni',
  });

const updateStockBodySchema = Joi.object({
  stock: Joi.number().integer().min(0).max(1000000).required().messages({
    'any.required': 'Le stock est requis',
    'number.min':   'Le stock doit être >= 0',
    'number.max':   'Le stock ne peut pas dépasser 1 000 000',
  }),
}).options({ stripUnknown: true });

// Exports — utilisés directement (pas appelés avec ())
// contrairement au pattern Cart — on garde la cohérence
// avec product.routes.js qui les utilise sans ()

module.exports = {
  productIdValidation:     validateWithJoi({ params: productIdParamSchema }),
  listProductsValidation:  validateWithJoi({ query:  listProductsQuerySchema }),
  myProductsValidation:    validateWithJoi({ query:  myProductsQuerySchema }),
  createProductValidation: validateWithJoi({ body:   createProductBodySchema }),
  updateProductValidation: validateWithJoi({ params: productIdParamSchema, body: updateProductBodySchema }),
  updateStockValidation:   validateWithJoi({ params: productIdParamSchema, body: updateStockBodySchema }),
};