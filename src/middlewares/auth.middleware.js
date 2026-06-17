'use strict';


const { verifyAccessToken } = require('../utils/token');
const { User }              = require('../models');
const apiResponse           = require('../utils/apiResponse');
const logger                = require('../utils/logger');
const { ROLES }             = require('../utils/constants');

module.exports = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return apiResponse.error(res, 'Non authentifié', 401, {
        errorCode: 'NOT_AUTHENTICATED',
      });
    }

    const token = authHeader.split(' ')[1];

    // Guard : header malformé "Bearer " sans token (split produit une string vide)
    if (!token) {
      return apiResponse.error(res, 'Token manquant', 401, {
        errorCode: 'NOT_AUTHENTICATED',
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (jwtError) {
      // Distinguer token expiré vs token invalide :
      // - TOKEN_EXPIRED → le frontend peut tenter un refresh automatique
      // - INVALID_TOKEN → rediriger vers login
      const isExpired = jwtError.name === 'TokenExpiredError';
      return apiResponse.error(
        res,
        isExpired ? 'Session expirée, veuillez vous reconnecter' : 'Token invalide',
        401,
        { errorCode: isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN' }
      );
    }

    const user = await User.findByPk(decoded.id);

    if (!user) {
      return apiResponse.error(res, 'Utilisateur introuvable', 401, {
        errorCode: 'USER_NOT_FOUND',
      });
    }

    // emailVerifiedAt === null → compte créé mais email non confirmé.
    // Un token JWT valide ne suffit pas : l'email doit avoir été vérifié.
    // Exception : les admins sont créés via script (seed/CLI) sans flux email —
    // ils bypassent cette vérification. isSuspended reste vérifié pour eux.
    if (!user.emailVerifiedAt && user.role !== ROLES.ADMIN) {
      return apiResponse.error(
        res,
        'Veuillez vérifier votre adresse email avant de continuer.',
        403,
        { errorCode: 'EMAIL_NOT_VERIFIED' }
      );
    }

    // Vérifier la suspension à chaque requête.
    // Un user suspendu après l'émission de son token doit être bloqué immédiatement
    // sans attendre l'expiration du JWT.
    if (user.isSuspended) {
      return apiResponse.error(res, 'Compte suspendu. Contactez le support.', 403, {
        errorCode: 'ACCOUNT_SUSPENDED',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    logger.error('auth.middleware.failed', {
      error:  error.message,
      method: req.method,
      // URL masquée en production (peut contenir des tokens dans les query params)
      url:    process.env.NODE_ENV !== 'production' ? req.originalUrl : undefined,
    });
    return apiResponse.error(res, 'Erreur d\'authentification', 500, {
      errorCode: 'AUTH_ERROR',
    });
  }
};