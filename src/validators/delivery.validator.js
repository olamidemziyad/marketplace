'use strict';


const Joi = require('joi');
const { validateWithJoi } = require('./common');

const VALID_STATUSES = [
  'pending', 'assigned', 'in_transit',
  'delivered', 'failed', 'returned', 'cancelled',
];

const VALID_ISSUE_TYPES = ['missing', 'damaged', 'wrong_item', 'late'];


const deliveryIdParamsSchema = Joi.object({
  deliveryId: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.uuid':  'deliveryId doit être un UUID valide',
      'any.required': 'deliveryId est requis',
    }),
});

const orderIdParamsSchema = Joi.object({
  orderId: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.uuid':  'orderId doit être un UUID valide',
      'any.required': 'orderId est requis',
    }),
});


const upsertDeliverySchema = Joi.object({
  carrier: Joi.string()
    .trim()
    .max(120)
    .optional()
    .messages({
      'string.max': 'Le transporteur ne peut pas dépasser 120 caractères',
    }),

  trackingNumber: Joi.string()
    .trim()
    .max(120)
    .optional()
    .messages({
      'string.max': 'Le numéro de suivi ne peut pas dépasser 120 caractères',
    }),

  status: Joi.string()
    .valid(...VALID_STATUSES)
    .optional()
    .messages({
      'any.only': 'Statut de livraison invalide',
    }),

  // Pas de contrainte .min('now') ici : dans un contexte upsert, la date peut
  // déjà être dans le passé si la livraison existait avant. Contraindre .min('now')
  // empêcherait tout update d'une livraison dont la date estimée est dépassée.
  // La validation métier (date cohérente avec le statut) est gérée dans le service.
  estimatedDeliveryAt: Joi.date()
    .iso()
    .optional()
    .allow(null)
    .messages({
      'date.format': 'estimatedDeliveryAt doit être une date ISO valide',
      'date.base':   'estimatedDeliveryAt doit être une date valide',
    }),

  deliveredAt: Joi.date()
    .iso()
    .optional()
    .allow(null)
    .messages({
      'date.format': 'deliveredAt doit être une date ISO valide',
      'date.base':   'deliveredAt doit être une date valide',
    }),

  slaHours: Joi.number()
    .integer()
    .min(1)
    .optional()
    .messages({
      'number.min':     'slaHours doit être supérieur à 0',
      'number.integer': 'slaHours doit être un entier',
    }),

  currentLocation: Joi.string()
    .trim()
    .max(255)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'currentLocation ne peut pas dépasser 255 caractères',
    }),

  notes: Joi.string()
    .trim()
    .max(1000)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'notes ne peut pas dépasser 1000 caractères',
    }),

  metadata: Joi.object()
    .optional()
    .allow(null)
    .messages({
      'object.base': 'metadata doit être un objet',
    }),
});


const updateStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...VALID_STATUSES)
    .required()
    .messages({
      'any.only':     'Statut de livraison invalide',
      'any.required': 'Le statut est requis',
    }),

  currentLocation: Joi.string()
    .trim()
    .max(255)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'currentLocation ne peut pas dépasser 255 caractères',
    }),

  notes: Joi.string()
    .trim()
    .max(1000)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'notes ne peut pas dépasser 1000 caractères',
    }),
});


const reportIssueSchema = Joi.object({
  issueType: Joi.string()
    .valid(...VALID_ISSUE_TYPES)
    .required()
    .messages({
      'any.only':     'Type de problème invalide (missing, damaged, wrong_item, late)',
      'any.required': 'Le type de problème est requis',
    }),

  description: Joi.string()
    .trim()
    .min(5)
    .max(1000)
    .required()
    .messages({
      'string.min':   'La description doit contenir au moins 5 caractères',
      'string.max':   'La description ne peut pas dépasser 1000 caractères',
      'any.required': 'La description est requise',
    }),
});


const listDeliveriesQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .optional()
    .messages({
      'number.min':     'page doit être supérieure à 0',
      'number.integer': 'page doit être un entier',
    }),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .optional()
    .messages({
      'number.min':     'limit doit être supérieure à 0',
      'number.max':     'limit ne peut pas dépasser 100',
      'number.integer': 'limit doit être un entier',
    }),

  status: Joi.string()
    .valid(...VALID_STATUSES)
    .optional()
    .messages({
      'any.only': 'Statut invalide',
    }),

  // Utilisés uniquement sur GET /admin (listAll)
  sellerId: Joi.string()
    .uuid()
    .optional()
    .messages({
      'string.uuid': 'sellerId doit être un UUID valide',
    }),

  buyerId: Joi.string()
    .uuid()
    .optional()
    .messages({
      'string.uuid': 'buyerId doit être un UUID valide',
    }),
});


const validateUpsertDelivery = validateWithJoi({
  params: orderIdParamsSchema.options({ stripUnknown: true }),
  body:   upsertDeliverySchema.options({ stripUnknown: true }),
});

const validateUpdateDeliveryStatus = validateWithJoi({
  params: deliveryIdParamsSchema.options({ stripUnknown: true }),
  body:   updateStatusSchema.options({ stripUnknown: true }),
});

// Utilisé sur GET /:deliveryId et PATCH /:deliveryId/confirm-received
const validateDeliveryIdParam = validateWithJoi({
  params: deliveryIdParamsSchema.options({ stripUnknown: true }),
});

// Utilisé sur GET /order/:orderId
const validateOrderIdParam = validateWithJoi({
  params: orderIdParamsSchema.options({ stripUnknown: true }),
});

const validateReportIssue = validateWithJoi({
  params: deliveryIdParamsSchema.options({ stripUnknown: true }),
  body:   reportIssueSchema.options({ stripUnknown: true }),
});

const validateListDeliveriesQuery = validateWithJoi({
  query: listDeliveriesQuerySchema.options({ stripUnknown: true }),
});

module.exports = {
  validateUpsertDelivery,
  validateUpdateDeliveryStatus,
  validateDeliveryIdParam,
  validateOrderIdParam,
  validateReportIssue,
  validateListDeliveriesQuery,
};
