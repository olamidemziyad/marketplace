'use strict';

// Extraction de la logique métier depuis productImage.controller.js
// Conforme aux contraintes : logique métier dans le service, controller = orchestration

const { Op }            = require('sequelize');
const { ProductImage, Product } = require('../models');
const sequelize         = require('../config/database');
const { deleteImage, deleteMultipleImages } = require('../config/cloudinary.config');
const createError       = require('../utils/createError');
const logger            = require('../utils/logger');
const { ROLES }         = require('../utils/constants');


const MAX_IMAGES_PER_PRODUCT  = 10;
const MAX_IMAGES_PER_UPLOAD   = 5;


/**
 * Vérifie qu'un produit existe et que l'utilisateur en est le propriétaire.
 * Les admins bypassent la vérification d'ownership.
 *
 * @throws createError 404 si produit introuvable
 * @throws createError 403 si non autorisé
 */
const checkProductOwnership = async (productId, userId, role, transaction = null) => {
  const product = await Product.findByPk(productId, { transaction });
  if (!product) throw createError('Produit introuvable', 404, 'PRODUCT_NOT_FOUND');
  if (product.sellerId !== userId && role !== ROLES.ADMIN) {
    throw createError('Non autorisé', 403, 'FORBIDDEN');
  }
  return product;
};


/**
 * Retourne toutes les images d'un produit, triées par isPrimary DESC, order ASC.
 */
const getImages = async (productId) => {
  const product = await Product.findByPk(productId);
  if (!product) throw createError('Produit introuvable', 404, 'PRODUCT_NOT_FOUND');

  const images = await ProductImage.findAll({
    where: { productId },
    order: [['isPrimary', 'DESC'], ['order', 'ASC']],
  });

  return { productId, totalImages: images.length, images };
};


/**
 * Crée les enregistrements DB pour les fichiers uploadés par multer/Cloudinary.
 * Toutes les créations sont dans une seule transaction.
 *
 * @param {string}   productId
 * @param {string}   userId
 * @param {string}   role
 * @param {Array}    files      - req.files (après multer)
 * @returns {ProductImage[]}
 */
const uploadImages = async (productId, userId, role, files) => {
  if (!files || files.length === 0) {
    throw createError('Aucun fichier image fourni', 400, 'NO_FILES');
  }
  if (files.length > MAX_IMAGES_PER_UPLOAD) {
    throw createError(`Maximum ${MAX_IMAGES_PER_UPLOAD} images par upload`, 400, 'TOO_MANY_FILES');
  }

  const transaction = await sequelize.transaction();
  try {
    await checkProductOwnership(productId, userId, role, transaction);

    const existingCount = await ProductImage.count({ where: { productId }, transaction });

    if (existingCount + files.length > MAX_IMAGES_PER_PRODUCT) {
      throw createError(
        `Ce produit a déjà ${existingCount} image(s). Maximum ${MAX_IMAGES_PER_PRODUCT} images par produit.`,
        400,
        'MAX_IMAGES_REACHED'
      );
    }

    const isPrimaryImage = existingCount === 0;
    const imageRecords   = [];

    for (let i = 0; i < files.length; i++) {
      const file  = files[i];
      const image = await ProductImage.create(
        {
          productId,
          url:       file.path,
          publicId:  file.filename,
          isPrimary: isPrimaryImage && i === 0,
          order:     existingCount + i,
          width:     file.width  ?? null,
          height:    file.height ?? null,
          format:    file.format ?? null,
          size:      file.size   ?? null,
        },
        { transaction }
      );
      imageRecords.push(image);
    }

    await transaction.commit();
    logger.info('product_image.upload.success', { productId, count: imageRecords.length });
    return imageRecords;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Définit une image comme image principale.
 * Le hook beforeUpdate du modèle gère l'unicité (remet isPrimary:false sur les autres).
 */
const setPrimary = async (productId, imageId, userId, role) => {
  const transaction = await sequelize.transaction();
  try {
    await checkProductOwnership(productId, userId, role, transaction);

    const image = await ProductImage.findOne({
      where: { id: imageId, productId },
      transaction,
    });
    if (!image) throw createError('Image introuvable pour ce produit', 404, 'IMAGE_NOT_FOUND');

    await image.update({ isPrimary: true }, { transaction });
    await transaction.commit();

    logger.info('product_image.set_primary.success', { productId, imageId });
    return image;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Réordonne les images d'un produit.
 * @param {Array<{ imageId: string, order: number }>} imageOrders
 */
const reorder = async (productId, imageOrders, userId, role) => {
  const transaction = await sequelize.transaction();
  try {
    await checkProductOwnership(productId, userId, role, transaction);

    for (const { imageId, order } of imageOrders) {
      await ProductImage.update(
        { order },
        { where: { id: imageId, productId }, transaction }
      );
    }

    const updatedImages = await ProductImage.findAll({
      where: { productId },
      order: [['order', 'ASC']],
      transaction,
    });

    await transaction.commit();
    logger.info('product_image.reorder.success', { productId, count: imageOrders.length });
    return updatedImages;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Supprime une image et promeut la suivante comme principale si nécessaire.
 */
const deleteOne = async (productId, imageId, userId, role) => {
  const transaction = await sequelize.transaction();
  try {
    await checkProductOwnership(productId, userId, role, transaction);

    const image = await ProductImage.findOne({
      where: { id: imageId, productId },
      transaction,
    });
    if (!image) throw createError('Image introuvable pour ce produit', 404, 'IMAGE_NOT_FOUND');

    const totalImages = await ProductImage.count({ where: { productId }, transaction });
    if (totalImages <= 1) {
      throw createError('Impossible de supprimer la dernière image du produit', 400, 'LAST_IMAGE');
    }

    const wasPrimary = image.isPrimary;

    // Suppression Cloudinary (externe — hors transaction)
    try {
      await deleteImage(image.publicId);
    } catch (cloudinaryErr) {
      logger.warn('product_image.cloudinary_delete.failed', {
        publicId: image.publicId,
        error:    cloudinaryErr.message,
      });
    }

    await image.destroy({ transaction });

    // Promotion de la prochaine image si celle supprimée était principale
    if (wasPrimary) {
      const next = await ProductImage.findOne({
        where: { productId },
        order: [['order', 'ASC']],
        transaction,
      });
      if (next) await next.update({ isPrimary: true }, { transaction });
    }

    await transaction.commit();
    logger.info('product_image.delete.success', { productId, imageId });
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


/**
 * Supprime toutes les images d'un produit.
 */
const deleteAll = async (productId, userId, role) => {
  const transaction = await sequelize.transaction();
  try {
    await checkProductOwnership(productId, userId, role, transaction);

    const images = await ProductImage.findAll({ where: { productId }, transaction });
    if (images.length === 0) {
      throw createError('Aucune image à supprimer', 404, 'NO_IMAGES');
    }

    // Suppression Cloudinary en batch (externe — hors transaction)
    try {
      await deleteMultipleImages(images.map((img) => img.publicId));
    } catch (cloudinaryErr) {
      logger.warn('product_image.cloudinary_delete_many.failed', { error: cloudinaryErr.message });
    }

    await ProductImage.destroy({ where: { productId }, transaction });
    await transaction.commit();

    logger.info('product_image.delete_all.success', { productId, count: images.length });
    return images.length;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


module.exports = {
  checkProductOwnership,
  getImages,
  uploadImages,
  setPrimary,
  reorder,
  deleteOne,
  deleteAll,
};