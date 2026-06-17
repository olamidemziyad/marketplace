'use strict';

const { Op } = require('sequelize');
const { Store, User, SellerProfile, sequelize } = require('../models');
const createError = require('../utils/createError');
const logger = require('../utils/logger');


const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const ensureUniqueSlug = async (baseSlug, excludeStoreId = null, transaction = null) => {
  const safeBase = baseSlug || `store-${Date.now()}`;
  let slug = safeBase;
  let counter = 1;

  while (true) {
    const where = { slug };
    if (excludeStoreId) where.id = { [Op.ne]: excludeStoreId };

    const existing = await Store.findOne({
      where,
      attributes: ['id'],
      ...(transaction && { transaction }),
    });

    if (!existing) return slug;
    slug = `${safeBase}-${counter++}`;
  }
};


const getStoreBySellerId = async (sellerId) => {
  try {
    return await Store.findOne({
      where: { sellerId },
      include: [
        {
          model: User,
          as: 'seller',
          attributes: ['id', 'name', 'email'],
          include: [
            {
              model: SellerProfile,
              as: 'sellerProfile',
              attributes: ['status', 'shopName'],
            },
          ],
        },
      ],
    });
  } catch (error) {
    logger.error('store.service.getStoreBySellerId.failed', {
      error: error.message,
      sellerId,
    });
    throw error;
  }
};

const getStoreBySlug = async (slug) => {
  try {
    return await Store.findOne({
      where: { slug, isActive: true },
      include: [
        {
          model: User,
          as: 'seller',
          attributes: ['id', 'name'],
        },
      ],
    });
  } catch (error) {
    logger.error('store.service.getStoreBySlug.failed', {
      error: error.message,
      slug,
    });
    throw error;
  }
};

const upsertStoreForSeller = async ({ sellerId, payload }) => {
  const transaction = await sequelize.transaction();

  try {
    const current = await Store.findOne({
      where: { sellerId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    // Résolution du nom de la boutique
    let storeName = String(payload.name || current?.name || '').trim();

    if (!storeName) {
      const profile = await SellerProfile.findOne({
        where: { userId: sellerId },
        attributes: ['shopName'],
        transaction,
      });
      if (profile?.shopName) {
        storeName = profile.shopName;
      }
    }

    if (!storeName) {
      throw createError('Le nom de la boutique est requis', 400, 'STORE_NAME_REQUIRED');
    }

    const requestedSlug = slugify(payload.slug || storeName);
    const slug = await ensureUniqueSlug(requestedSlug, current?.id || null, transaction);

    let store;
    let created;

    if (!current) {
      store = await Store.create(
        {
          sellerId,
          name: storeName,
          slug,
          description: payload.description || null,
          logoUrl: payload.logoUrl || null,
          bannerUrl: payload.bannerUrl || null,
          isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
          metadata: payload.metadata || null,
        },
        { transaction }
      );
      created = true;
    } else {
      await current.update(
        {
          name: storeName,
          slug,
          description: payload.description !== undefined ? payload.description : current.description,
          logoUrl: payload.logoUrl !== undefined ? payload.logoUrl : current.logoUrl,
          bannerUrl: payload.bannerUrl !== undefined ? payload.bannerUrl : current.bannerUrl,
          isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : current.isActive,
          metadata: payload.metadata !== undefined ? payload.metadata : current.metadata,
        },
        { transaction }
      );
      store = current;
      created = false;
    }

    await transaction.commit();
    return { store, created };
  } catch (error) {
    await transaction.rollback();
    logger.error('store.service.upsertStoreForSeller.failed', {
      error: error.message,
      sellerId,
    });
    throw error;
  }
};

module.exports = {
  getStoreBySellerId,
  getStoreBySlug,
  upsertStoreForSeller,
};