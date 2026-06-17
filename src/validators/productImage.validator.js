'use strict';

const Joi = require('joi');
const { validateWithJoi } = require('./common');

// RÉÉCRITURE COMPLÈTE : express-validator → Joi
// Raisons :
// 1. Tout le projet utilise Joi — deux systèmes de validation = deux formats
//    d'erreur différents côté frontend
// 2. express-validator n'a pas d'équivalent à stripUnknown
// 3. La classe instanciée (new ProductImageValidator()) rendait validateUpload
//    inutilisable comme middleware sans () dans les routes


// Helpers réutilisables

const productIdParam = Joi.object({
  productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID du produit est requis",
    'any.required': "L'ID du produit est requis",
    'string.guid':  "L'ID du produit doit être un UUID valide",
  }),
});

const imageIdParam = Joi.object({
  productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID du produit est requis",
    'any.required': "L'ID du produit est requis",
    'string.guid':  "L'ID du produit doit être un UUID valide",
  }),
  imageId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID de l'image est requis",
    'any.required': "L'ID de l'image est requis",
    'string.guid':  "L'ID de l'image doit être un UUID valide",
  }),
});


// Schémas body

// validateReorder : tableau d'objets { imageId, order }
const reorderBodySchema = Joi.object({
  imageOrders: Joi.array()
    .items(
      Joi.object({
        imageId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
          'string.empty': 'Chaque imageId est requis',
          'any.required': 'Chaque imageId est requis',
          'string.guid':  'Chaque imageId doit être un UUID valide',
        }),
        order: Joi.number().integer().min(0).required().messages({
          'number.base':    "L'ordre doit être un nombre",
          'number.min':     "L'ordre doit être >= 0",
          'number.integer': "L'ordre doit être un entier",
          'any.required':   "L'ordre est requis",
        }),
      })
    )
    .min(1)
    .required()
    .messages({
      'array.base':    'imageOrders doit être un tableau',
      'array.min':     'imageOrders doit contenir au moins un élément',
      'any.required':  'imageOrders est requis',
    }),
}).options({ stripUnknown: true });


// Exports — même pattern que product.validator.js
// Utilisés directement dans les routes (sans ())

module.exports = {
  // GET / — récupérer les images d'un produit (public)
  validateGetImages: validateWithJoi({ params: productIdParam }),

  // POST / — upload (params seulement, les fichiers sont gérés par multer/cloudinary)
  validateUpload: validateWithJoi({ params: productIdParam }),

  // PATCH /:imageId/set-primary
  validateSetPrimary: validateWithJoi({ params: imageIdParam }),

  // PATCH /reorder
  validateReorder: validateWithJoi({ params: productIdParam, body: reorderBodySchema }),

  // DELETE /:imageId
  validateDeleteImage: validateWithJoi({ params: imageIdParam }),

  // DELETE /
  validateDeleteAll: validateWithJoi({ params: productIdParam }),
};