'use strict';


const apiResponse = require('../utils/apiResponse');
const logger      = require('../utils/logger');
const userService = require('../services/user.service');

// Helper : propager les erreurs métier du service ou retourner un 500 générique
const handleError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


exports.getProfile = async (req, res) => {
  try {
    const user = await userService.getProfile(req.user.id);
    return apiResponse.success(res, user, 'Profil récupéré avec succès');
  } catch (error) {
    return handleError(res, error, 'user.getProfile.failed');
  }
};


exports.updateProfile = async (req, res) => {
  try {
    // req.user déjà chargé par auth.middleware
    // req.body déjà validé et stripé par validateWithJoi
    const user = await userService.updateProfile(req.user, req.body);
    return apiResponse.success(res, user, 'Profil mis à jour avec succès');
  } catch (error) {
    return handleError(res, error, 'user.updateProfile.failed');
  }
};


exports.deleteAccount = async (req, res) => {
  try {
    await userService.deleteAccount(req.user);
    return apiResponse.success(res, null, 'Compte supprimé avec succès');
  } catch (error) {
    return handleError(res, error, 'user.deleteAccount.failed');
  }
};


exports.listUsers = async (req, res) => {
  try {
    // validateWithJoi({ query }) + convert:true a déjà casté page/limit en number
    // et isSuspended en boolean — pas besoin de parseInt ou de isSuspended === 'true'
    const { page, limit, role, isSuspended, search } = req.validatedQuery || {};

    const result = await userService.listUsers({ page, limit, role, isSuspended, search });

    // result = { items, totalItems, page, totalPages, limit } (formatPage)
    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Utilisateurs récupérés avec succès');
  } catch (error) {
    return handleError(res, error, 'user.listUsers.failed');
  }
};


exports.getUserById = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    const user   = await userService.getUserById(id);

    if (!user) {
      return apiResponse.error(res, 'Utilisateur introuvable', 404, {
        errorCode: 'USER_NOT_FOUND',
      });
    }

    return apiResponse.success(res, user, 'Utilisateur récupéré avec succès');
  } catch (error) {
    return handleError(res, error, 'user.getUserById.failed');
  }
};


exports.suspendUser = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};

    // Empêcher un admin de se suspendre lui-même
    if (id === req.user.id) {
      return apiResponse.error(
        res,
        'Vous ne pouvez pas suspendre votre propre compte',
        400,
        { errorCode: 'CANNOT_SUSPEND_SELF' }
      );
    }

    const user = await userService.suspendUser(id);

    if (!user) {
      return apiResponse.error(res, 'Utilisateur introuvable', 404, {
        errorCode: 'USER_NOT_FOUND',
      });
    }

    return apiResponse.success(res, user, 'Compte suspendu avec succès');
  } catch (error) {
    return handleError(res, error, 'user.suspendUser.failed');
  }
};


exports.unsuspendUser = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    const user   = await userService.unsuspendUser(id);

    if (!user) {
      return apiResponse.error(res, 'Utilisateur introuvable', 404, {
        errorCode: 'USER_NOT_FOUND',
      });
    }

    return apiResponse.success(res, user, 'Compte réactivé avec succès');
  } catch (error) {
    return handleError(res, error, 'user.unsuspendUser.failed');
  }
};