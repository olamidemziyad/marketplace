// Juste pour des tests

'use strict';

const { User }               = require('../models');
const notificationService    = require('../services/notification.service');
const apiResponse            = require('../utils/apiResponse');
const logger                 = require('../utils/logger');

// 1. User.findOne() sans where → User.findByPk(req.user.id)
//    Avant : retournait un user aléatoire selon les données en DB
//    Maintenant : utilise l'admin connecté comme destinataire du test
// 2. console.error → logger.error
// 3. res.json() → apiResponse
// 4. error.message ne doit jamais être exposé au client

exports.sendTestNotificationEmail = async (req, res) => {
  try {
    // req.user.id est disponible grâce à authMiddleware + authorize('admin')
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'name', 'email'],
    });

    if (!user) {
      return apiResponse.error(res, 'Utilisateur introuvable', 404);
    }

    if (!user.email) {
      return apiResponse.error(res, "L'admin connecté n'a pas d'email en DB", 400);
    }

    const notification = await notificationService.notify({
      userId:  user.id,
      type:    req.body.type || 'payment_success',
      channel: 'email',
      email:   user.email,
      payload: {
        buyerName:     user.name || 'Test User',
        orderId:       req.body.orderId       || 'TEST-ORDER-001',
        amount:        req.body.amount        || 15000,
        paymentMethod: req.body.paymentMethod || 'pawapay',
      },
    });

    logger.info('notification.test.sent', {
      notificationId: notification.id,
      adminId:        user.id,
      email:          user.email,
      type:           notification.type,
    });

    return apiResponse.success(res, {
      notificationId: notification.id,
      emailStatus:    notification.emailStatus,
      sentTo:         user.email,
      type:           notification.type,
    }, 'Email de test envoyé');

  } catch (error) {
    // error.message n'est jamais exposé au client
    logger.error('notification.test.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur lors de l\'envoi du test', 500);
  }
};