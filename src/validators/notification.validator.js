'use strict';

const Joi                    = require('joi');
const { validateWithJoi }    = require('./common');
const { NOTIFICATION_TYPES } = require('../utils/constants');

// CRÉATION DE ZÉRO : ce fichier n'existait pas
// Couvre toutes les routes du notification.controller.js
// + la route de test notificationTest.controller.js


// Helpers réutilisables

const notificationIdParam = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID de la notification est requis",
    'any.required': "L'ID de la notification est requis",
    'string.guid':  "L'ID de la notification doit être un UUID valide",
  }),
});


// Query schemas

// GET /notifications — liste avec pagination + filtre unreadOnly
const listNotificationsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.min': 'page doit être un entier positif',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'limit doit être entre 1 et 100',
    'number.max': 'limit doit être entre 1 et 100',
  }),
  // Filtre : uniquement les notifications non lues
  unreadOnly: Joi.boolean().optional(),
});


// Body schemas

// POST /test-notification-email — body optionnel avec valeurs par défaut
const testNotificationBodySchema = Joi.object({
  // Type parmi les types valides déclarés dans les constantes centrales
  type: Joi.string()
    .valid(...NOTIFICATION_TYPES)
    .optional()
    .default('payment_success')
    .messages({
      'any.only': `Type invalide. Valeurs acceptées : ${NOTIFICATION_TYPES.join(', ')}`,
    }),

  orderId: Joi.string()
    .max(100)
    .optional()
    .default('TEST-ORDER-001')
    .messages({
      'string.max': "orderId ne peut pas dépasser 100 caractères",
    }),

  amount: Joi.number()
    .integer()
    .min(1)
    .optional()
    .default(15000)
    .messages({
      'number.min':     'amount doit être > 0',
      'number.integer': 'amount doit être un entier (en XAF)',
    }),

  paymentMethod: Joi.string()
    .valid('pawapay', 'orange_money', 'mtn_momo', 'card', 'cash')
    .optional()
    .default('pawapay')
    .messages({
      'any.only': 'paymentMethod invalide',
    }),

}).options({ stripUnknown: true });


// Exports — utilisés directement dans les routes (sans ())

module.exports = {
  // GET /notifications
  validateListNotifications: validateWithJoi({
    query: listNotificationsQuerySchema,
  }),

  // GET /notifications/count — params seulement (pas de body ni query)
  // Aucune validation nécessaire — userId vient du token

  // PATCH /notifications/:id/read
  validateMarkAsRead: validateWithJoi({
    params: notificationIdParam,
  }),

  // DELETE /notifications/:id
  validateDeleteNotification: validateWithJoi({
    params: notificationIdParam,
  }),

  // POST /notifications/test-email (admin)
  validateTestNotification: validateWithJoi({
    body: testNotificationBodySchema,
  }),
};
