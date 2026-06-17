'use strict';


const createError = require('../utils/createError');

const { Op }     = require('sequelize');
const sequelize  = require('../config/database');
const {
  Product,
  ProductImage,
  ProductVariant,
  Category,
  User,
  SellerProfile,
} = require('../models');

// 1. Le service est maintenant importé et utilisé par le controller
//    (avant il était défini mais jamais utilisé)
// 2. defaultIncludes enrichi pour couvrir tous les cas du controller
// 3. listProducts reçoit les filtres et construit le where ici
//    (logique extraite du controller)
// 5. checkSellerOwnership — helper d'ownership réutilisable


// Includes standards
// Réutilisés par listProducts, getProductById,
// getMyProducts pour rester cohérent partout

const defaultIncludes = [
  {
    model:      ProductImage,
    as:         'images',
    attributes: ['id', 'url', 'isPrimary', 'order'],
    required:   false,
  },
  {
    model:    ProductVariant,
    as:       'variants',
    where:    { isActive: true },
    required: false,
    attributes: ['id', 'optionName', 'optionValue', 'additionalPrice', 'stock', 'isActive'],
  },
  {
    model:      Category,
    as:         'category',
    attributes: ['id', 'name', 'slug'],
  },
  {
    model:      User,
    as:         'seller',
    attributes: ['id', 'name', 'email'],
    include: [
      {
        model:      SellerProfile,
        as:         'sellerProfile',
        attributes: ['shopName', 'status'],
      },
    ],
  },
];

// Includes allégés pour getMyProducts (seller dashboard)
// Pas besoin du seller (c'est lui-même) ni des variants
const sellerDashboardIncludes = [
  {
    model:      ProductImage,
    as:         'images',
    attributes: ['id', 'url', 'isPrimary', 'order'],
    required:   false,
  },
  {
    model:      Category,
    as:         'category',
    attributes: ['id', 'name', 'slug'],
  },
];

// Includes pour getProductById (page détail)
// Version complète avec les dimensions des images
const detailIncludes = [
  {
    model:      ProductImage,
    as:         'images',
    attributes: ['id', 'url', 'isPrimary', 'order', 'width', 'height', 'format'],
    required:   false,
  },
  {
    model:    ProductVariant,
    as:       'variants',
    where:    { isActive: true },
    required: false,
    attributes: ['id', 'optionName', 'optionValue', 'additionalPrice', 'stock', 'isActive'],
  },
  {
    model:      Category,
    as:         'category',
    attributes: ['id', 'name', 'slug'],
  },
  {
    model:      User,
    as:         'seller',
    attributes: ['id', 'name', 'email'],
    include: [
      {
        model:      SellerProfile,
        as:         'sellerProfile',
        attributes: ['shopName', 'status'],
      },
    ],
  },
];

// Ordre SQL images : image principale d'abord, ensuite par ordre
const imageOrder = [
  [{ model: ProductImage, as: 'images' }, 'isPrimary', 'DESC'],
  [{ model: ProductImage, as: 'images' }, 'order',     'ASC'],
];


// listProducts
// Utilisé par getProducts (public) et getMyProducts (seller)

const listProducts = ({
  where   = {},
  limit   = 20,
  offset  = 0,
  order   = [['createdAt', 'DESC'], ...imageOrder],
  forSeller = false, // true → includes allégés (seller dashboard)
} = {}) =>
  Product.findAndCountAll({
    where,
    limit,
    offset,
    order,
    include:  forSeller ? sellerDashboardIncludes : defaultIncludes,
    distinct: true, // évite les doublons de count avec les jointures hasMany
  });


// getProductById
// Page détail produit (public)
// onlyActive: false pour l'admin ou le seller sur son propre produit

const getProductById = (id, { onlyActive = true } = {}) => {
  const where = { id };
  if (onlyActive) where.isActive = true;

  return Product.findOne({
    where,
    include: detailIncludes,
    order:   imageOrder,
  });
};


// getProductsByIds
// Utilisé par cart.validateCart et order.createCheckoutSession
// Retourne uniquement les champs nécessaires aux calculs

const getProductsByIds = (ids) =>
  Product.findAll({
    where:      { id: { [Op.in]: ids }, isActive: true },
    attributes: ['id', 'title', 'price', 'stock', 'isActive', 'sellerId'],
  });


// createProduct
// Crée un produit tout en laissant la validation des données au controller
// et renvoie l'instance créée.

const createProduct = async (productData) => {
  // Vérifier que la catégorie existe pour éviter les erreurs FK en base
  if (productData.categoryId) {
    const category = await Category.findByPk(productData.categoryId);
    if (!category) {
      throw createError('Catégorie introuvable', 400, 'CATEGORY_NOT_FOUND');
    }
  }

  return Product.create(productData);
};


// checkSellerOwnership
// Vérifie qu'un produit appartient bien au seller connecté.
// Utilisé par updateProduct, deleteProduct, toggleStatus, updateStock.
// Retourne le produit si ok, null si introuvable ou pas owner.

const checkSellerOwnership = (productId, sellerId, transaction = null) =>
  Product.findOne({
    where:       { id: productId, sellerId },
    transaction,
  });


// updateStock
// quand le seller et le order service mettent à jour le stock
// en même temps

const updateStock = async (productId, newStock, sellerId) => {
  const transaction = await sequelize.transaction();
  try {
    const product = await Product.findOne({
      where:       { id: productId, sellerId },
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    if (!product) {
      await transaction.rollback();
      return null;
    }

    await product.update({ stock: newStock }, { transaction });
    await transaction.commit();
    return product;
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};


// decrementStock
// Utilisé par order.controller lors de la création d'une commande

const decrementStock = (productId, quantity, transaction) =>
  Product.decrement('stock', {
    by:          quantity,
    where:       { id: productId },
    transaction,
  });


// incrementStock
// Utilisé par order.controller lors de l'annulation d'une commande

const incrementStock = (productId, quantity, transaction) =>
  Product.increment('stock', {
    by:          quantity,
    where:       { id: productId },
    transaction,
  });


// getRelatedProducts
// Même catégorie, exclut le produit courant, limite 6
// Utilisé sur la page détail produit

const getRelatedProducts = (productId, categoryId) =>
  Product.findAll({
    where: {
      categoryId,
      isActive: true,
      id: { [Op.ne]: productId },
    },
    include: [
      {
        model:    ProductImage,
        as:       'images',
        where:    { isPrimary: true },
        required: false,
        attributes: ['id', 'url'],
      },
    ],
    limit: 6,
    order: [['createdAt', 'DESC']],
  });


// softDeleteProduct
// Soft delete explicite via paranoid: true
// Force la désactivation avant suppression pour
// que les CartItems soient marqués indisponibles
// par syncCartItems avant la prochaine visite

const softDeleteProduct = async (productId, sellerId) => {
  const transaction = await sequelize.transaction();
  try {
    const product = await Product.findOne({
      where:       { id: productId, sellerId },
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    if (!product) {
      await transaction.rollback();
      return null;
    }

    // Désactiver d'abord pour que les requêtes publiques ne le voient plus
    // immédiatement, même avant que syncCartItems soit passé
    await product.update({ isActive: false }, { transaction });

    // Soft delete : remplit deletedAt, Sequelize l'exclut des requêtes normales
    await product.destroy({ transaction });

    await transaction.commit();
    return product;
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};


module.exports = {
  createProduct,
  listProducts,
  getProductById,
  getProductsByIds,
  checkSellerOwnership,
  updateStock,
  decrementStock,
  incrementStock,
  getRelatedProducts,
  softDeleteProduct,
};