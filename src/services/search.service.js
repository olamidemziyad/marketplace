'use strict';

const { Op }                                                        = require('sequelize');
const { Product, ProductImage, Category, User, SellerProfile, ProductVariant } = require('../models');
const createError                                                   = require('../utils/createError');

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeSortField = (value) => {
  const allowed = new Set(['createdAt', 'price', 'title']);
  return allowed.has(value) ? value : 'createdAt';
};

const normalizeSortOrder = (value) =>
  String(value || '').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

/**
 * Échappe les caractères spéciaux MySQL LIKE : % et _
 * Empêche l'injection de wildcards via le paramètre q
 */
const escapeLike = (value) =>
  String(value).replace(/[%_\\]/g, (char) => `\\${char}`);

/* ------------------------------------------------------------------ */
/* Where clause builder                                                */
/* ------------------------------------------------------------------ */

const buildProductWhereClause = (params = {}) => {
  const where = { isActive: true };
  const { q, categoryId, sellerId, minPrice, maxPrice, inStock } = params;

  if (q && String(q).trim().length > 0) {
    const safeQ = escapeLike(String(q).trim());
    where[Op.or] = [
      { title:       { [Op.like]: `%${safeQ}%` } },
      { description: { [Op.like]: `%${safeQ}%` } },
    ];
  }

  if (categoryId) where.categoryId = categoryId;
  if (sellerId)   where.sellerId   = sellerId;

  if (inStock === true) {
    where.stock = { [Op.gt]: 0 };
  }

  const min = Number.parseFloat(minPrice);
  const max = Number.parseFloat(maxPrice);
  if (Number.isFinite(min) || Number.isFinite(max)) {
    where.price = {};
    if (Number.isFinite(min)) where.price[Op.gte] = min;
    if (Number.isFinite(max)) where.price[Op.lte] = max;
  }

  return where;
};

/* ------------------------------------------------------------------ */
/* Service functions                                                   */
/* ------------------------------------------------------------------ */

/**
 * Recherche paginée de produits avec filtres et tri
 */
const searchProducts = async (params = {}) => {
  const page   = parsePositiveInt(params.page,  1);
  const limit  = Math.min(parsePositiveInt(params.limit, 20), 100);
  const offset = (page - 1) * limit;
  const where  = buildProductWhereClause(params);

  const include = [
    {
      model:      User,
      as:         'seller',
      attributes: ['id', 'name', 'email'],
      include:    [
        {
          model:      SellerProfile,
          as:         'sellerProfile',
          attributes: ['shopName', 'status'],
        },
      ],
    },
    {
      model:      Category,
      as:         'category',
      attributes: ['id', 'name', 'slug'],
    },
    {
      model:      ProductImage,
      as:         'images',
      attributes: ['id', 'url', 'isPrimary', 'order'],
      required:   false,
    },
  ];

  if (params.optionName || params.optionValue) {
    const variantWhere = { isActive: true };
    if (params.optionName)  variantWhere.optionName  = params.optionName;
    if (params.optionValue) variantWhere.optionValue = params.optionValue;
    include.push({
      model:      ProductVariant,
      as:         'variants',
      attributes: ['id', 'optionName', 'optionValue', 'additionalPrice', 'stock'],
      where:      variantWhere,
      required:   true,
    });
  } else {
    include.push({
      model:      ProductVariant,
      as:         'variants',
      attributes: ['id', 'optionName', 'optionValue', 'additionalPrice', 'stock'],
      where:      { isActive: true },
      required:   false,
    });
  }

  const { count, rows } = await Product.findAndCountAll({
    where,
    include,
    distinct: true,
    limit,
    offset,
    order: [[normalizeSortField(params.sortBy), normalizeSortOrder(params.sortOrder)]],
  });

  return {
    products: rows,
    pagination: {
      total:      count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  };
};

/**
 * Suggestions de titres de produits (autocomplete)
 * q est déjà validé (min 2) par Joi en amont
 */
const searchSuggestions = async ({ q, limit = 8 }) => {
  const safeQ = escapeLike(String(q).trim());

  const rows = await Product.findAll({
    where: {
      isActive: true,
      title:    { [Op.like]: `%${safeQ}%` },
    },
    attributes: ['id', 'title'],
    limit:      Math.min(parsePositiveInt(limit, 8), 20),
    order:      [['title', 'ASC']],
  });

  return rows.map((row) => ({ id: row.id, title: row.title }));
};

module.exports = {
  searchProducts,
  searchSuggestions,
};