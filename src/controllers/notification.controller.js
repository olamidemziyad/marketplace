'use strict';


const apiResponse         = require('../utils/apiResponse');
const logger              = require('../utils/logger');
const notificationService = require('../services/notification.service');


const getNotifications = async (req, res) => {
  try {
    // validateWithJoi + convert:true a déjà casté page/limit en number
    // et unreadOnly en boolean
    const { page, limit, unreadOnly } = req.validatedQuery || {};

    const result = await notificationService.getByUserId({
      userId: req.user.id,
      page,
      limit,
      unreadOnly,
    });

    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Notifications récupérées avec succès');
  } catch (error) {
    logger.error('notification.list.failed', { error: error.message, userId: req.user.id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const getUnreadCount = async (req, res) => {
  try {
    const count = await notificationService.getUnreadCount(req.user.id);
    return apiResponse.success(res, { count }, 'Compteur récupéré');
  } catch (error) {
    logger.error('notification.count.failed', { error: error.message, userId: req.user.id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const markAsRead = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};

    const notification = await notificationService.markAsRead({
      notificationId: id,
      userId:         req.user.id,
    });

    if (!notification) return apiResponse.error(res, 'Notification introuvable', 404);

    return apiResponse.success(res, notification, 'Notification marquée comme lue');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('notification.markAsRead.failed', {
      error: error.message, notificationId: id, userId: req.user.id,
    });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const markAllAsRead = async (req, res) => {
  try {
    const updatedCount = await notificationService.markAllAsRead(req.user.id);
    return apiResponse.success(
      res,
      { updatedCount },
      `${updatedCount} notification(s) marquée(s) comme lue(s)`
    );
  } catch (error) {
    logger.error('notification.markAllAsRead.failed', { error: error.message, userId: req.user.id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const deleteNotification = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};

    const notification = await notificationService.deleteNotification({
      notificationId: id,
      userId:         req.user.id,
    });

    if (!notification) return apiResponse.error(res, 'Notification introuvable', 404);

    logger.info('notification.delete.success', { notificationId: id, userId: req.user.id });
    return apiResponse.success(res, null, 'Notification supprimée');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('notification.delete.failed', {
      error: error.message, notificationId: id, userId: req.user.id,
    });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};