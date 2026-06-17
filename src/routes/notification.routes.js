'use strict';

const express            = require('express');
const router             = express.Router();
const rateLimit          = require('express-rate-limit');
const authMiddleware     = require('../middlewares/auth.middleware');
const authorize          = require('../middlewares/authorize');
const notificationController     = require('../controllers/notification.controller');
const notificationTestController = require('../controllers/notificationTest.controller');
const {
  validateListNotifications,
  validateMarkAsRead,
  validateDeleteNotification,
  validateTestNotification,
} = require('../validators/notification.validator');

// Il regroupe :
// 1. Les routes REST réelles (lecture, marquage lu, suppression)
// 2. La route de test admin (uniquement hors production)


// Rate limiters

// Lecture — léger mais on limite quand même le polling abusif
const readLimiter = rateLimit({
  windowMs:        60 * 1000, // 1 minute
  max:             60,        // 60 lectures/min
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de requêtes, réessayez dans une minute.',
  },
});

// Mutations — marquer lu, supprimer
const mutationLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             30,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de modifications, réessayez dans une minute.',
  },
});


// Routes utilisateur authentifié

// GET /notifications — liste paginée (avec ?unreadOnly=true possible)
router.get(
  '/',
  authMiddleware,
  readLimiter,
  validateListNotifications,
  notificationController.getNotifications
);

// GET /notifications/count — badge non lus
// IMPORTANT : déclaré AVANT /:id pour éviter qu'Express
// matche "count" comme un UUID → 400
router.get(
  '/count',
  authMiddleware,
  readLimiter,
  notificationController.getUnreadCount
);

// PATCH /notifications/read-all — tout marquer comme lu
// IMPORTANT : déclaré AVANT /:id pour la même raison
router.patch(
  '/read-all',
  authMiddleware,
  mutationLimiter,
  notificationController.markAllAsRead
);

// PATCH /notifications/:id/read — marquer une notification comme lue
router.patch(
  '/:id/read',
  authMiddleware,
  mutationLimiter,
  validateMarkAsRead,
  notificationController.markAsRead
);

// DELETE /notifications/:id — supprimer une notification
router.delete(
  '/:id',
  authMiddleware,
  mutationLimiter,
  validateDeleteNotification,
  notificationController.deleteNotification
);


// Route de test admin
// DÉSACTIVÉE EN PRODUCTION via guard NODE_ENV
// Cette route ne doit jamais être accessible en production
// même protégée par authorize('admin') — un endpoint de test
// n'a pas sa place sur un serveur de production

if (process.env.NODE_ENV !== 'production') {
  router.post(
    '/test-email',
    authMiddleware,
    authorize('admin'),
    validateTestNotification,
    notificationTestController.sendTestNotificationEmail
  );
}


module.exports = router;