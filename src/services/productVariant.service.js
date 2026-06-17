'use strict';


const { Op }      = require('sequelize');
const sequelize   = require('../config/database');
const { Product, ProductVariant } = require('../models');
const createError = require('../utils/createError');


const listByProductId = (productId) =>
  ProductVariant.findAll({
    where: { productId, isActive: true },
    order: [['createdAt', 'ASC']],
  });


const getById = (id) => ProductVariant.findByPk(id);


const createForSellerProduct = async ({ sellerId, productId, payload }) => {
  const transaction = await sequelize.transaction();
  try {
    const product = await Product.findOne({
      where:       { id: productId, sellerId },
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    if (!product) {
      throw createError("Produit non trouvé ou vous n'êtes pas autorisé", 404, 'PRODUCT_NOT_FOUND');
    }

    const existing = await ProductVariant.findOne({
      where: { productId, optionName: payload.optionName, optionValue: payload.optionValue },
      transaction,
    });
    if (existing) {
      throw createError(
        `Un variant "${payload.optionName} / ${payload.optionValue}" existe déjà pour ce produit`,
        409,
        'VARIANT_DUPLICATE'
      );
    }

    const requestedStock       = payload.stock ?? 0;
    const currentVariantsStock = (await ProductVariant.sum('stock', { where: { productId }, transaction })) || 0;

    if (currentVariantsStock + requestedStock > product.stock) {
      throw createError(
        `Stock insuffisant. Stock total produit : ${product.stock}. Déjà alloué aux variants : ${currentVariantsStock}.`,
        400,
        'INSUFFICIENT_STOCK'
      );
    }

    const variant = await ProductVariant.create(
      {
        productId,
        sku:             payload.sku             ?? null,
        optionName:      payload.optionName,
        optionValue:     payload.optionValue,
        additionalPrice: payload.additionalPrice ?? 0,
        stock:           requestedStock,
        isActive:        payload.isActive !== undefined ? Boolean(payload.isActive) : true,
        metadata:        payload.metadata        ?? null,
      },
      { transaction }
    );

    await transaction.commit();
    return variant;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    // Doublon détecté par la contrainte DB (race condition)
    if (err.name === 'SequelizeUniqueConstraintError') {
      throw createError('Un variant avec ces options existe déjà pour ce produit', 409, 'VARIANT_DUPLICATE');
    }
    throw err;
  }
};


const updateForSellerProduct = async ({ sellerId, variantId, payload }) => {
  const transaction = await sequelize.transaction();
  try {
    const variant = await ProductVariant.findByPk(variantId, {
      include:     [{ model: Product, as: 'product', attributes: ['id', 'sellerId', 'stock'] }],
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    if (!variant || !variant.product || variant.product.sellerId !== sellerId) {
      throw createError("Variant non trouvé ou vous n'êtes pas autorisé", 404, 'VARIANT_NOT_FOUND');
    }

    if (payload.optionName !== undefined || payload.optionValue !== undefined) {
      const newOptionName  = payload.optionName  ?? variant.optionName;
      const newOptionValue = payload.optionValue ?? variant.optionValue;

      const duplicate = await ProductVariant.findOne({
        where: {
          productId:   variant.productId,
          optionName:  newOptionName,
          optionValue: newOptionValue,
          id:          { [Op.ne]: variantId },
        },
        transaction,
      });
      if (duplicate) {
        throw createError(
          `Un variant "${newOptionName} / ${newOptionValue}" existe déjà pour ce produit`,
          409,
          'VARIANT_DUPLICATE'
        );
      }
    }

    if (payload.stock !== undefined) {
      const currentVariantsStock = (await ProductVariant.sum('stock', {
        where: { productId: variant.productId, id: { [Op.ne]: variantId } },
        transaction,
      })) || 0;

      if (currentVariantsStock + payload.stock > variant.product.stock) {
        throw createError(
          `Stock insuffisant. Stock total produit : ${variant.product.stock}. Alloué aux autres variants : ${currentVariantsStock}.`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }
    }

    await variant.update(
      {
        sku:             payload.sku             !== undefined ? payload.sku             : variant.sku,
        optionName:      payload.optionName      !== undefined ? payload.optionName      : variant.optionName,
        optionValue:     payload.optionValue     !== undefined ? payload.optionValue     : variant.optionValue,
        additionalPrice: payload.additionalPrice !== undefined ? payload.additionalPrice : variant.additionalPrice,
        stock:           payload.stock           !== undefined ? payload.stock           : variant.stock,
        isActive:        payload.isActive        !== undefined ? Boolean(payload.isActive) : variant.isActive,
        metadata:        payload.metadata        !== undefined ? payload.metadata        : variant.metadata,
      },
      { transaction }
    );

    await transaction.commit();
    return variant;
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    if (err.name === 'SequelizeUniqueConstraintError') {
      throw createError('Un variant avec ces options existe déjà pour ce produit', 409, 'VARIANT_DUPLICATE');
    }
    throw err;
  }
};


const deleteForSellerProduct = async ({ sellerId, variantId }) => {
  const transaction = await sequelize.transaction();
  try {
    const variant = await ProductVariant.findByPk(variantId, {
      include:     [{ model: Product, as: 'product', attributes: ['id', 'sellerId'] }],
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    if (!variant || !variant.product || variant.product.sellerId !== sellerId) {
      throw createError("Variant non trouvé ou vous n'êtes pas autorisé", 404, 'VARIANT_NOT_FOUND');
    }

    await variant.update({ isActive: false }, { transaction });
    await transaction.commit();
  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


module.exports = {
  listByProductId,
  getById,
  createForSellerProduct,
  updateForSellerProduct,
  deleteForSellerProduct,
};