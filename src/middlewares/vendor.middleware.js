'use strict';

const { SellerProfile } = require('../models');
const apiResponse       = require('../utils/apiResponse');
const logger            = require('../utils/logger');
const { SELLER_STATUS } = require('../utils/constants');

module.exports = async (req, res, next) => {
  try {
    const sellerProfile = await SellerProfile.findOne({
      where: { userId: req.user.id },
    });

    if (!sellerProfile) {
      return apiResponse.error(res, 'Profil vendeur introuvable', 403, {
        errorCode: 'SELLER_PROFILE_NOT_FOUND',
      });
    }

    // Chaque statut a son message explicite
    if (sellerProfile.status !== SELLER_STATUS.APPROVED) {
      const messages = {
        [SELLER_STATUS.PENDING]:  'Votre profil vendeur est en attente de validation.',
        [SELLER_STATUS.REJECTED]: 'Votre profil vendeur a été rejeté. Contactez le support.',
        [SELLER_STATUS.SUSPENDED]:'Votre profil vendeur est suspendu. Contactez le support.',
      };

      const message = messages[sellerProfile.status]
        || 'Votre profil vendeur n\'est pas autorisé à effectuer cette action.';

      return apiResponse.error(res, message, 403, {
        errorCode: 'SELLER_NOT_APPROVED',
      });
    }

    req.sellerProfile = sellerProfile;
    return next();
  } catch (error) {
    logger.error('vendor.middleware.failed', {
      userId: req.user?.id,
      error:  error.message,
    });
    return apiResponse.error(res, 'Erreur lors de la vérification du vendeur', 500);
  }
};