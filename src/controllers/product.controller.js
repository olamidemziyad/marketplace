'use strict';


const apiResponse    = require('../utils/apiResponse');
const logger         = require('../utils/logger');
const productService = require('../services/product.service');
const { getPagination, formatPage } = require('../utils/pagination');

// Normalization des query params — gardés ici car purement HTTP

const normalizeSortField = (value) => {
  const allowed = new Set(['createdAt', 'price', 'title']);
  return allowed.has(value) ? value : 'createdAt';
};

const normalizeSortOrder = (value) =>
  String(value || '').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';


exports.createProduct = async (req, res) => {
  try {
    const { title, description, price, stock, categoryId, isActive } = req.body;

    const product = await productService.createProduct({
      title,
      description,
      price,
      stock,
      categoryId,
      isActive: isActive ?? true,
      sellerId: req.user.id,
    });

    logger.info('product.create.success', { productId: product.id, sellerId: req.user.id });
    return apiResponse.created(res, product, 'Produit créé avec succès');
  } catch (error) {
    logger.error('product.create.failed', { error: error.message, sellerId: req.user.id });
    if (error?.code === 'CATEGORY_NOT_FOUND') {
      return apiResponse.error(res, 'Catégorie introuvable', 400, { errorCode: 'CATEGORY_NOT_FOUND' });
    }
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.getProducts = async (req, res) => {
  try {
    // validateWithJoi + convert:true a déjà casté page/limit en number
    const {
      page, limit, search, categoryId, sellerId,
      minPrice, maxPrice, sortBy, sortOrder,
    } = req.validatedQuery || {};

    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

    const { Op } = require('sequelize');
    const where  = { isActive: true };

    if (search) {
      where[Op.or] = [
        { title:       { [Op.like]: `%${search.slice(0, 100)}%` } },
        { description: { [Op.like]: `%${search.slice(0, 100)}%` } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;
    if (sellerId)   where.sellerId   = sellerId;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price[Op.gte] = minPrice;
      if (maxPrice !== undefined) where.price[Op.lte] = maxPrice;
    }

    const result = await productService.listProducts({
      where,
      limit:  safeLimit,
      offset,
      order:  [[normalizeSortField(sortBy), normalizeSortOrder(sortOrder)]],
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return apiResponse.paginated(res, items, pagination);
  } catch (error) {
    logger.error('product.list.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.getProductById = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    const product = await productService.getProductById(id, { onlyActive: true });

    if (!product) return apiResponse.error(res, 'Produit introuvable', 404);

    return apiResponse.success(res, product, 'Produit récupéré avec succès');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.getById.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.getMyProducts = async (req, res) => {
  try {
    const { page, limit, isActive } = req.validatedQuery || {};
    const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

    const where = { sellerId: req.user.id };
    if (isActive !== undefined) where.isActive = isActive;

    const result = await productService.listProducts({
      where,
      limit:     safeLimit,
      offset,
      order:     [['createdAt', 'DESC']],
      forSeller: true,
    });

    const { items, ...pagination } = formatPage(result, safePage, safeLimit);
    return apiResponse.paginated(res, items, pagination, 'Mes produits récupérés');
  } catch (error) {
    logger.error('product.myProducts.failed', { error: error.message, sellerId: req.user.id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    const product = await productService.checkSellerOwnership(id, req.user.id);

    if (!product) return apiResponse.error(res, 'Produit non trouvé ou accès non autorisé', 404);

    const { title, description, price, stock, categoryId, isActive } = req.body;
    await product.update({ title, description, price, stock, categoryId, isActive });

    logger.info('product.update.success', { productId: product.id, sellerId: req.user.id });
    return apiResponse.success(res, product, 'Produit mis à jour avec succès');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.update.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.toggleProductStatus = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const product = await productService.checkSellerOwnership(id, req.user.id);

    if (!product) return apiResponse.error(res, 'Produit non trouvé ou accès non autorisé', 404);

    await product.update({ isActive: !product.isActive });

    const message = product.isActive ? 'Produit activé' : 'Produit désactivé';
    logger.info('product.toggleStatus.success', { productId: product.id, isActive: product.isActive, sellerId: req.user.id });
    return apiResponse.success(res, { id: product.id, isActive: product.isActive }, message);
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.toggleStatus.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.updateStock = async (req, res) => {
  try {
    const { id }    = req.validatedParams || {};
    const { stock } = req.body;

    if (!Number.isInteger(stock) || stock < 0) {
      return apiResponse.error(res, 'Stock invalide (entier >= 0 requis)', 400);
    }

    const product = await productService.updateStock(id, stock, req.user.id);

    if (!product) return apiResponse.error(res, 'Produit non trouvé ou accès non autorisé', 404);

    logger.info('product.updateStock.success', { productId: product.id, stock: product.stock, sellerId: req.user.id });
    return apiResponse.success(res, { id: product.id, stock: product.stock }, 'Stock mis à jour');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.updateStock.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.deleteProduct = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const product = await productService.softDeleteProduct(id, req.user.id);

    if (!product) return apiResponse.error(res, 'Produit non trouvé ou accès non autorisé', 404);

    logger.info('product.delete.success', { productId: id, sellerId: req.user.id });
    return apiResponse.success(res, null, 'Produit supprimé avec succès');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.delete.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


exports.getRelatedProducts = async (req, res) => {
  try {
    const { id }  = req.validatedParams || {};
    const product = await productService.getProductById(id, { onlyActive: true });

    if (!product) return apiResponse.error(res, 'Produit introuvable', 404);

    const related = await productService.getRelatedProducts(product.id, product.categoryId);
    return apiResponse.success(res, related, 'Produits similaires récupérés');
  } catch (error) {
    const { id } = req.validatedParams || {};
    logger.error('product.related.failed', { error: error.message, productId: id });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};