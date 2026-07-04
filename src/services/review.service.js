'use strict';

const { Review, Product, User, Order, OrderItem, sequelize, Sequelize } = require('../models');
const { Op } = require('sequelize');
const createError = require('../utils/createError');

/**
 * Vérifie qu'un acheteur a bien commandé le produit
 * (statuts confirmant un achat réel)
 */
const verifyPurchase = async ({ buyerId, productId }) => {
  const item = await OrderItem.findOne({
    where: { productId },
    include: [
      {
        model: Order,
        as: 'order',
        where: {
          buyerId,
          status: { [Op.in]: ['paid', 'processing', 'shipped', 'delivered'] },
        },
        attributes: ['id', 'status'],
      },
    ],
  });
  return Boolean(item);
};

/**
 * Liste les avis d'un produit avec agrégats (count, avgRating)
 */
const listByProduct = async ({ productId, page = 1, limit = 20, includeHidden = false }) => {
  const safePage  = Number(page)  > 0 ? Number(page)             : 1;
  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 100) : 20;

  const where = { productId };
  if (!includeHidden) where.isVisible = true;

  const { count, rows } = await Review.findAndCountAll({
    where,
    include: [{ model: User, as: 'buyer', attributes: ['id', 'name'] }],
    limit:  safeLimit,
    offset: (safePage - 1) * safeLimit,
    order:  [['createdAt', 'DESC']],
  });

  const aggregates = await Review.findOne({
    where:      { productId, isVisible: true },
    attributes: [
      [Sequelize.fn('COUNT', Sequelize.col('id')), 'count'],
      [Sequelize.fn('AVG',   Sequelize.col('rating')), 'avgRating'],
    ],
    raw: true,
  });

  return {
    reviews: rows,
    summary: {
      count:     Number(aggregates?.count    || 0),
      avgRating: Number(aggregates?.avgRating || 0).toFixed(2),
    },
    pagination: {
      total:      count,
      page:       safePage,
      limit:      safeLimit,
      totalPages: Math.ceil(count / safeLimit),
    },
  };
};

/**
 * Liste les avis publies par un acheteur
 */
const listByBuyer = async ({ buyerId, page = 1, limit = 20 }) => {
  const safePage = Number(page) > 0 ? Number(page) : 1;
  const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 100) : 20;

  const { count, rows } = await Review.findAndCountAll({
    where: { buyerId },
    include: [
      {
        model: Product,
        as: 'product',
        attributes: ['id', 'name', 'images', 'price'],
      },
    ],
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
    order: [['createdAt', 'DESC']],
  });

  return {
    reviews: rows,
    pagination: {
      total: count,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(count / safeLimit),
    },
  };
};

/**
 * Crée ou met à jour l'avis d'un acheteur sur un produit (upsert)
 */
const createOrUpdateReview = async ({ buyerId, productId, rating, comment }) => {
  const product = await Product.findByPk(productId);
  if (!product || !product.isActive) {
    throw createError('Produit introuvable', 404, 'PRODUCT_NOT_FOUND');
  }

  const hasPurchased = await verifyPurchase({ buyerId, productId });
  if (!hasPurchased) {
    throw createError(
      'Avis réservé aux clients ayant acheté ce produit',
      403,
      'REVIEW_PURCHASE_REQUIRED'
    );
  }

  const transaction = await sequelize.transaction();
  try {
    const existing = await Review.findOne({
      where: { productId, buyerId },
      lock:  transaction.LOCK.UPDATE,
      transaction,
    });

    let review;
    let created;

    if (!existing) {
      review = await Review.create(
        {
          productId,
          buyerId,
          rating:           Number(rating),
          comment:          comment || null,
          verifiedPurchase: true,
          isVisible:        true,
        },
        { transaction }
      );
      created = true;
    } else {
      await existing.update(
        {
          rating:           Number(rating),
          comment:          comment !== undefined ? comment : existing.comment,
          verifiedPurchase: true,
          isVisible:        true,
          moderationReason: null,
          moderatedAt:      null,
        },
        { transaction }
      );
      review   = existing;
      created  = false;
    }

    await transaction.commit();
    return { review, created };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
};

/**
 * Supprime (soft delete) un avis — propriétaire ou admin
 */
const deleteReview = async ({ reviewId, actorId, role }) => {
  const transaction = await sequelize.transaction();
  try {
    const review = await Review.findByPk(reviewId, {
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });
    if (!review) throw createError('Avis introuvable', 404, 'REVIEW_NOT_FOUND');

    const isOwner = review.buyerId === actorId;
    const isAdmin = role === 'admin';
    if (!isOwner && !isAdmin) {
      throw createError('Accès non autorisé', 403, 'REVIEW_FORBIDDEN');
    }

    await review.destroy({ transaction });
    await transaction.commit();
    return { success: true };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
};

/**
 * Modère un avis (admin) — masque/révèle + raison
 */
const moderateReview = async ({ reviewId, isVisible, moderationReason }) => {
  const transaction = await sequelize.transaction();
  try {
    const review = await Review.findByPk(reviewId, {
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });
    if (!review) throw createError('Avis introuvable', 404, 'REVIEW_NOT_FOUND');

    await review.update(
      {
        isVisible:        Boolean(isVisible),
        moderatedAt:      new Date(),
        moderationReason: moderationReason || null,
      },
      { transaction }
    );

    await transaction.commit();
    return { review };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
};

module.exports = {
  listByProduct,
  listByBuyer,
  createOrUpdateReview,
  deleteReview,
  moderateReview,
};
