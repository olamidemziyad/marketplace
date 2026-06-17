'use strict';


const apiResponse           = require('../utils/apiResponse');
const logger                = require('../utils/logger');
const productVariantService = require('../services/productVariant.service');
const { Product }           = require('../models');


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


const listProductVariants = async (req, res) => {
  try {
    const { productId } = req.validatedParams || {};

    const product = await Product.findByPk(productId, { attributes: ['id', 'isActive'] });
    if (!product)          return apiResponse.error(res, 'Produit introuvable', 404, { errorCode: 'PRODUCT_NOT_FOUND' });
    if (!product.isActive) return apiResponse.error(res, 'Produit non disponible', 400, { errorCode: 'PRODUCT_INACTIVE' });

    const variants = await productVariantService.listByProductId(productId);
    return apiResponse.success(res, { variants, count: variants.length });
  } catch (error) {
    return handleError(res, error, 'variant.list.failed');
  }
};


const createProductVariant = async (req, res) => {
  try {
    const { productId } = req.validatedParams || {};

    const variant = await productVariantService.createForSellerProduct({
      sellerId:  req.user.id,
      productId,
      payload:   req.body,
    });

    logger.info('variant.create.success', { variantId: variant.id, productId, sellerId: req.user.id });

    return apiResponse.created(res, variant, 'Variant créé avec succès');
  } catch (error) {
    return handleError(res, error, 'variant.create.failed');
  }
};


const updateProductVariant = async (req, res) => {
  try {
    const { variantId } = req.validatedParams || {};

    const variant = await productVariantService.updateForSellerProduct({
      sellerId:  req.user.id,
      variantId,
      payload:   req.body,
    });

    logger.info('variant.update.success', { variantId, sellerId: req.user.id });
    return apiResponse.success(res, variant, 'Variant mis à jour avec succès');
  } catch (error) {
    return handleError(res, error, 'variant.update.failed');
  }
};


const deleteProductVariant = async (req, res) => {
  try {
    const { variantId } = req.validatedParams || {};

    await productVariantService.deleteForSellerProduct({
      sellerId:  req.user.id,
      variantId,
    });

    logger.info('variant.delete.success', { variantId, sellerId: req.user.id });
    return apiResponse.success(res, null, 'Variant désactivé avec succès');
  } catch (error) {
    return handleError(res, error, 'variant.delete.failed');
  }
};


module.exports = {
  listProductVariants,
  createProductVariant,
  updateProductVariant,
  deleteProductVariant,
};