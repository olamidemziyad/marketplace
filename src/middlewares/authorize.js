'use strict';

const apiResponse = require('../utils/apiResponse');
const logger      = require('../utils/logger');

module.exports = function authorize(...allowedRoles) {
  return (req, res, next) => {
    try {
      const user = req.user;

      // Ce cas ne devrait jamais arriver si authorize() est toujours
      // utilisé après authMiddleware — mais on garde le filet de sécurité
      if (!user) {
        return apiResponse.error(res, 'Non authentifié', 401, {
          errorCode: 'NOT_AUTHENTICATED',
        });
      }

      if (!allowedRoles.includes(user.role)) {
        return apiResponse.error(res, 'Accès refusé : rôle non autorisé', 403, {
          errorCode: 'FORBIDDEN',
        });
      }

      next();
    } catch (error) {
      logger.error('authorize.failed', { error: error.message });
      return apiResponse.error(res, 'Erreur serveur', 500);
    }
  };
};