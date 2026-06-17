'use strict';

const apiResponse = require('../utils/apiResponse');
const logger = require('../utils/logger');
const storeService = require('../services/store.service');

const getMyStore = async (req, res) => {
  try {
    const store = await storeService.getStoreBySellerId(req.user.id);

    if (!store) {
      return apiResponse.error(res, 'Boutique introuvable', 404);
    }

    return apiResponse.success(res, store);
  } catch (error) {
    logger.error('store.get_my_store.failed', {
      error: error.message,
      sellerId: req.user.id,
    });
    return apiResponse.error(res, 'Erreur lors de la récupération de la boutique', 500);
  }
};

const upsertMyStore = async (req, res) => {
  try {
    const { store, created } = await storeService.upsertStoreForSeller({
      sellerId: req.user.id,
      payload: req.body,
    });

    return apiResponse.success(
      res,
      store,
      created ? 'Boutique créée avec succès' : 'Boutique mise à jour avec succès',
      created ? 201 : 200
    );
  } catch (error) {
    logger.error('store.upsert_my_store.failed', {
      error: error.message,
      sellerId: req.user.id,
    });

    if (error.statusCode) {
      return apiResponse.error(res, error.message, error.statusCode);
    }

    return apiResponse.error(res, 'Erreur lors de la sauvegarde de la boutique', 500);
  }
};

const getStoreBySlug = async (req, res) => {
  try {
    const store = await storeService.getStoreBySlug(req.params.slug);

    if (!store) {
      return apiResponse.error(res, 'Boutique introuvable', 404);
    }

    return apiResponse.success(res, store);
  } catch (error) {
    logger.error('store.get_by_slug.failed', {
      error: error.message,
      slug: req.params.slug,
    });
    return apiResponse.error(res, 'Erreur lors de la récupération de la boutique', 500);
  }
};

module.exports = {
  getMyStore,
  upsertMyStore,
  getStoreBySlug,
};