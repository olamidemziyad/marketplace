'use strict';

const Joi = require('joi');
const { validateWithJoi } = require('./common');


const VALID_CITIES = [
  'Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Maroua',
  'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Buea', 'Autre',
];

const VALID_DELIVERY_METHODS = ['home_delivery', 'agency_pickup'];


const createAddressSchema = Joi.object({
  label: Joi.string().trim().min(2).max(50).required().messages({
    'string.empty': 'Le libellé est requis',
    'any.required': 'Le libellé est requis',
    'string.min':   'Le libellé doit contenir entre 2 et 50 caractères',
    'string.max':   'Le libellé doit contenir entre 2 et 50 caractères',
  }),

  fullName: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Le nom complet est requis',
    'any.required': 'Le nom complet est requis',
    'string.min':   'Le nom doit contenir entre 2 et 100 caractères',
    'string.max':   'Le nom doit contenir entre 2 et 100 caractères',
  }),

  // La normalisation (6XXXXXXXX → 2376XXXXXXXX) est faite dans le service
  phone: Joi.string().trim().required().messages({
    'string.empty': 'Le numéro de téléphone est requis',
    'any.required': 'Le numéro de téléphone est requis',
  }),

  line1: Joi.string().trim().min(5).max(255).required().messages({
    'string.empty': "L'adresse (ligne 1) est requise",
    'any.required': "L'adresse (ligne 1) est requise",
    'string.min':   "L'adresse doit contenir entre 5 et 255 caractères",
    'string.max':   "L'adresse doit contenir entre 5 et 255 caractères",
  }),

  line2: Joi.string().trim().max(255).optional().allow(null, '').messages({
    'string.max': 'La ligne 2 ne peut pas dépasser 255 caractères',
  }),

  city: Joi.string().valid(...VALID_CITIES).required().messages({
    'string.empty': 'La ville est requise',
    'any.required': 'La ville est requise',
    'any.only':     'Ville non prise en charge. Veuillez sélectionner une ville valide.',
  }),

  landmark: Joi.string().trim().max(255).optional().allow(null, '').messages({
    'string.max': 'Le repère visuel ne peut pas dépasser 255 caractères',
  }),

  deliveryMethod: Joi.string().valid(...VALID_DELIVERY_METHODS)
    .optional().default('home_delivery').messages({
      'any.only': 'La méthode de livraison doit être home_delivery ou agency_pickup',
    }),

  region: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'La région est requise',
    'any.required': 'La région est requise',
    'string.min':   'La région doit contenir entre 2 et 100 caractères',
    'string.max':   'La région doit contenir entre 2 et 100 caractères',
  }),

  country: Joi.string().trim().min(2).max(50).optional().default('Cameroun').messages({
    'string.min': 'Le pays doit contenir entre 2 et 50 caractères',
    'string.max': 'Le pays doit contenir entre 2 et 50 caractères',
  }),

  isDefault: Joi.boolean().optional().messages({
    'boolean.base': 'isDefault doit être un booléen',
  }),

  deliveryInstructions: Joi.string().trim().max(1000).optional().allow(null, '').messages({
    'string.max': 'Les instructions ne peuvent pas dépasser 1000 caractères',
  }),
});

const updateAddressSchema = Joi.object({
  label: Joi.string().trim().min(2).max(50).optional().messages({
    'string.min': 'Le libellé doit contenir entre 2 et 50 caractères',
    'string.max': 'Le libellé doit contenir entre 2 et 50 caractères',
  }),

  fullName: Joi.string().trim().min(2).max(100).optional().messages({
    'string.min': 'Le nom doit contenir entre 2 et 100 caractères',
    'string.max': 'Le nom doit contenir entre 2 et 100 caractères',
  }),

  phone: Joi.string().trim().optional().messages({
    'string.empty': 'Le numéro de téléphone ne peut pas être vide',
  }),

  line1: Joi.string().trim().min(5).max(255).optional().messages({
    'string.min': "L'adresse doit contenir entre 5 et 255 caractères",
    'string.max': "L'adresse doit contenir entre 5 et 255 caractères",
  }),

  line2: Joi.string().trim().max(255).optional().allow(null, '').messages({
    'string.max': 'La ligne 2 ne peut pas dépasser 255 caractères',
  }),

  city: Joi.string().valid(...VALID_CITIES).optional().messages({
    'any.only': 'Ville non prise en charge. Veuillez sélectionner une ville valide.',
  }),

  landmark: Joi.string().trim().max(255).optional().allow(null, '').messages({
    'string.max': 'Le repère visuel ne peut pas dépasser 255 caractères',
  }),

  deliveryMethod: Joi.string().valid(...VALID_DELIVERY_METHODS).optional().messages({
    'any.only': 'La méthode de livraison doit être home_delivery ou agency_pickup',
  }),

  region: Joi.string().trim().min(2).max(100).optional().messages({
    'string.min': 'La région doit contenir entre 2 et 100 caractères',
    'string.max': 'La région doit contenir entre 2 et 100 caractères',
  }),

  country: Joi.string().trim().min(2).max(50).optional().messages({
    'string.min': 'Le pays doit contenir entre 2 et 50 caractères',
    'string.max': 'Le pays doit contenir entre 2 et 50 caractères',
  }),

  isDefault: Joi.boolean().optional().messages({
    'boolean.base': 'isDefault doit être un booléen',
  }),

  deliveryInstructions: Joi.string().trim().max(1000).optional().allow(null, '').messages({
    'string.max': 'Les instructions ne peuvent pas dépasser 1000 caractères',
  }),
});


const addressIdParamSchema = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID est requis",
    'any.required': "L'ID est requis",
    'string.guid':  "L'ID doit être un UUID valide",
  }),
});

const createAddressSchemaStrict = createAddressSchema.options({ stripUnknown: true });
const updateAddressSchemaStrict = updateAddressSchema.options({ stripUnknown: true });


module.exports = {
  validateCreate: validateWithJoi({ body: createAddressSchemaStrict }),
  validateUpdate: validateWithJoi({ params: addressIdParamSchema, body: updateAddressSchemaStrict }),
  validateId:     validateWithJoi({ params: addressIdParamSchema }),
};