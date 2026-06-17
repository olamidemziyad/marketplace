'use strict';


const Joi = require('joi');
const { normalizeCameroonPhone }                  = require('../utils/cameroonPhone');
const { validateWithJoi }                         = require('./common');
const { PAYMENT_METHODS, PAWAPAY_CORRESPONDENTS } = require('../utils/constants');


const checkoutSchema = Joi.object({
  addressId: Joi.string().uuid({ version: 'uuidv4' }).optional().messages({
    'string.guid': "L'ID de l'adresse doit être un UUID valide",
  }),

  shippingAddress: Joi.object({
    fullName: Joi.string().trim().required(),
    phone:    Joi.string().trim().required(),
    street:   Joi.string().trim().required(),
    city: Joi.string().valid(
      'Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Maroua',
      'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Buea', 'Autre'
    ).required().messages({
      'any.only': 'Ville non prise en charge. Veuillez sélectionner une ville valide.',
    }),
    landmark:       Joi.string().max(255).optional().allow(null, ''),
    deliveryMethod: Joi.string().valid('home_delivery', 'agency_pickup').optional().default('home_delivery'),
    region:         Joi.string().optional().allow(null, ''),
    country:        Joi.string().optional().default('Cameroun'),
  }).optional(),

  paymentMethod: Joi.string().valid(PAYMENT_METHODS.PAWAPAY).required().messages({
    'string.empty': 'La méthode de paiement est requise',
    'any.required': 'La méthode de paiement est requise',
    'any.only':     'Méthode de paiement invalide (pawapay)',
  }),

  phoneNumber: Joi.string().trim().required().messages({
    'string.empty': 'Le numéro de téléphone est requis pour PawaPay',
    'any.required': 'Le numéro de téléphone est requis pour PawaPay',
  }),

  correspondent: Joi.string().trim().uppercase().valid(...PAWAPAY_CORRESPONDENTS).required().messages({
    'string.empty': 'Le correspondant PawaPay est requis',
    'any.required': 'Le correspondant PawaPay est requis',
    'any.only':     'Correspondent PawaPay non supporté',
  }),

  customerNotes: Joi.string().max(500).optional().allow(null, '').messages({
    'string.max': 'Les notes ne peuvent pas dépasser 500 caractères',
  }),
})
  .custom((value, helpers) => {
    if (!value.addressId && !value.shippingAddress) {
      return helpers.message("L'adresse de livraison ou un addressId est requis");
    }

    const normalizedPhone = normalizeCameroonPhone(value.phoneNumber);
    if (!normalizedPhone) {
      return helpers.message(
        'Numéro invalide. Formats acceptés : +2376XXXXXXXX, 2376XXXXXXXX ou 6XXXXXXXX'
      );
    }

    value.phoneNumber = normalizedPhone;
    return value;
  })
  .options({ stripUnknown: true });



const updateStatusSchema = Joi.object({
  status: Joi.string()
    .valid(
      'pending', 'paid', 'confirmed', 'processing', 'shipped',
      'delivered', 'completed', 'disputed', 'cancelled', 'refunded'
    )
    .required()
    .messages({
      'string.empty': 'Le statut est requis',
      'any.required': 'Le statut est requis',
      'any.only':     'Statut invalide',
    }),
}).options({ stripUnknown: true });



const trackingNumberSchema = Joi.object({
  trackingNumber: Joi.string().min(3).max(100).required().messages({
    'string.empty': 'Le numéro de suivi est requis',
    'any.required': 'Le numéro de suivi est requis',
    'string.min':   'Le numéro de suivi doit contenir entre 3 et 100 caractères',
    'string.max':   'Le numéro de suivi doit contenir entre 3 et 100 caractères',
  }),
}).options({ stripUnknown: true });



const cancelOrderSchema = Joi.object({
  reason: Joi.string().max(500).optional().allow(null, '').messages({
    'string.max': 'La raison ne peut pas dépasser 500 caractères',
  }),
}).options({ stripUnknown: true });



const disputeOrderSchema = Joi.object({
  reason: Joi.string().min(10).max(1000).required().messages({
    'string.empty': 'La raison du litige est requise',
    'any.required': 'La raison du litige est requise',
    'string.min':   'La raison du litige doit contenir au moins 10 caractères',
    'string.max':   'La raison du litige ne peut pas dépasser 1000 caractères',
  }),
}).options({ stripUnknown: true });



const resolveDisputeSchema = Joi.object({
  resolution: Joi.string().valid('refund', 'reject').required().messages({
    'any.required': 'La résolution est requise',
    'any.only':     'Résolution invalide (refund ou reject)',
  }),
  notes: Joi.string().max(1000).optional().allow(null, ''),
}).options({ stripUnknown: true });



const orderIdParamSchema = Joi.object({
  orderId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID de la commande est requis",
    'any.required': "L'ID de la commande est requis",
    'string.guid':  "L'ID de la commande doit être un UUID valide",
  }),
});

const sessionIdParamSchema = Joi.object({
  sessionId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': 'Le sessionId est requis',
    'any.required': 'Le sessionId est requis',
    'string.guid':  'Le sessionId doit être un UUID valide',
  }),
});



const VALID_STATUSES = [
  'pending', 'paid', 'confirmed', 'processing', 'shipped',
  'delivered', 'completed', 'disputed', 'cancelled', 'refunded',
];

const orderListQuerySchema = Joi.object({
  page:   Joi.number().integer().min(1).optional(),
  limit:  Joi.number().integer().min(1).max(100).optional(),
  status: Joi.string().valid(...VALID_STATUSES).optional().messages({
    'any.only': 'Statut invalide',
  }),
});

const adminOrderListQuerySchema = Joi.object({
  page:     Joi.number().integer().min(1).optional(),
  limit:    Joi.number().integer().min(1).max(100).optional(),
  status:   Joi.string().valid(...VALID_STATUSES).optional().messages({
    'any.only': 'Statut invalide',
  }),
  sellerId: Joi.string().uuid({ version: 'uuidv4' }).optional().messages({
    'string.guid': 'sellerId doit être un UUID valide',
  }),
  buyerId: Joi.string().uuid({ version: 'uuidv4' }).optional().messages({
    'string.guid': 'buyerId doit être un UUID valide',
  }),
});



module.exports = {
  validateCheckout:            validateWithJoi({ body: checkoutSchema }),
  validateUpdateStatus:        validateWithJoi({ params: orderIdParamSchema, body: updateStatusSchema }),
  validateTrackingNumber:      validateWithJoi({ params: orderIdParamSchema, body: trackingNumberSchema }),
  validateCancelOrder:         validateWithJoi({ params: orderIdParamSchema, body: cancelOrderSchema }),
  validateDisputeOrder:        validateWithJoi({ params: orderIdParamSchema, body: disputeOrderSchema }),
  validateResolveDispute:      validateWithJoi({ params: orderIdParamSchema, body: resolveDisputeSchema }),
  validateSessionId:           validateWithJoi({ params: sessionIdParamSchema }),
  validateOrderId:             validateWithJoi({ params: orderIdParamSchema }),
  validateOrderListQuery:      validateWithJoi({ query: orderListQuerySchema }),
  validateAdminOrderListQuery: validateWithJoi({ query: adminOrderListQuerySchema }),
};