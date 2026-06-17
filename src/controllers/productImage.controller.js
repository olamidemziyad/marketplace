'use strict';


const productImageService = require('../services/productImage.service');
const apiResponse         = require('../utils/apiResponse');
const logger              = require('../utils/logger');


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


const getProductImages = async (req, res) => {
  try {
    const { productId } = req.validatedParams || {};
    const result = await productImageService.getImages(productId);
    return apiResponse.success(res, result, 'Images récupérées avec succès');
  } catch (error) {
    return handleError(res, error, 'product_image.get_all.failed');
  }
};


const uploadProductImages = async (req, res) => {
  try {
    const { productId } = req.validatedParams || {};
    const images = await productImageService.uploadImages(
      productId,
      req.user.id,
      req.user.role,
      req.files
    );
    return apiResponse.created(
      res,
      images,
      `${images.length} image(s) uploadée(s) avec succès`
    );
  } catch (error) {
    return handleError(res, error, 'product_image.upload.failed');
  }
};


const setPrimaryImage = async (req, res) => {
  try {
    const { productId, imageId } = req.validatedParams || {};
    const image = await productImageService.setPrimary(
      productId, imageId, req.user.id, req.user.role
    );
    return apiResponse.success(res, image, 'Image principale définie avec succès');
  } catch (error) {
    return handleError(res, error, 'product_image.set_primary.failed');
  }
};


const reorderImages = async (req, res) => {
  try {
    const { productId }   = req.validatedParams || {};
    const { imageOrders } = req.body;
    const images = await productImageService.reorder(
      productId, imageOrders, req.user.id, req.user.role
    );
    return apiResponse.success(res, images, 'Ordre des images mis à jour avec succès');
  } catch (error) {
    return handleError(res, error, 'product_image.reorder.failed');
  }
};


const deleteProductImage = async (req, res) => {
  try {
    const { productId, imageId } = req.validatedParams || {};
    await productImageService.deleteOne(productId, imageId, req.user.id, req.user.role);
    return apiResponse.success(res, null, 'Image supprimée avec succès');
  } catch (error) {
    return handleError(res, error, 'product_image.delete.failed');
  }
};


const deleteAllProductImages = async (req, res) => {
  try {
    const { productId } = req.validatedParams || {};
    const count = await productImageService.deleteAll(productId, req.user.id, req.user.role);
    return apiResponse.success(res, null, `${count} image(s) supprimée(s) avec succès`);
  } catch (error) {
    return handleError(res, error, 'product_image.delete_all.failed');
  }
};


module.exports = {
  uploadProductImages,
  getProductImages,
  setPrimaryImage,
  reorderImages,
  deleteProductImage,
  deleteAllProductImages,
};