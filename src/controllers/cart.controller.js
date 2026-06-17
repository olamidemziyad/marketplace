'use strict';


const { CartItem, Product }  = require('../models');
const sequelize              = require('../config/database');
const apiResponse            = require('../utils/apiResponse');
const logger                 = require('../utils/logger');
const cartService            = require('../services/cart.service');


const getCart = async (req, res) => {
  try {
    const userId = req.user.id;

    let cart = await cartService.getActiveCartByUserId(userId);

    if (!cart) {
      // getOrCreateCart(userId, null) créait un panier hors transaction
      // → risque de panier orphelin si la réponse échouait ensuite.
      // On retourne une structure vide virtuelle sans écriture DB.
      return apiResponse.success(
        res,
        { id: null, items: [], totalItems: 0, subtotal: 0, status: 'active' },
        'Panier vide'
      );
    }

    await cart.update({ lastActivityAt: new Date() });

    return apiResponse.success(res, cart, 'Panier récupéré avec succès');
  } catch (error) {
    logger.error('cart.get.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const addToCart = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const userId                      = req.user.id;
    const { productId, quantity = 1 } = req.body;

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      await transaction.rollback();
      return apiResponse.error(res, 'Quantité invalide (1-100)', 400);
    }

    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!product) {
      await transaction.rollback();
      return apiResponse.error(res, 'Produit introuvable', 404);
    }
    if (!product.isActive) {
      await transaction.rollback();
      return apiResponse.error(res, 'Produit non disponible', 400);
    }
    if (product.sellerId === userId) {
      await transaction.rollback();
      return apiResponse.error(res, 'Vous ne pouvez pas acheter votre propre produit', 400);
    }

    const cart = await cartService.getOrCreateCart(userId, transaction);

    const cartItem = await CartItem.findOne({
      where:       { cartId: cart.id, productId },
      transaction,
      lock:        transaction.LOCK.UPDATE,
    });

    const newQty = cartItem ? cartItem.quantity + quantity : quantity;

    if (product.stock < newQty) {
      await transaction.rollback();
      return apiResponse.error(res, `Stock insuffisant (${product.stock} disponible)`, 400);
    }

    let result;
    let isCreated = false;

    if (cartItem) {
      await cartItem.update(
        { quantity: newQty, subtotal: newQty * product.price },
        { transaction }
      );
      result = cartItem;
    } else {
      const itemCount = await CartItem.count({ where: { cartId: cart.id }, transaction });
      if (itemCount >= 50) {
        await transaction.rollback();
        return apiResponse.error(res, 'Le panier ne peut pas contenir plus de 50 articles différents', 400);
      }

      result = await CartItem.create(
        {
          cartId:   cart.id,
          productId,
          sellerId: product.sellerId,
          quantity,
          unitPrice: product.price,
          subtotal:  quantity * product.price,
          productSnapshot: { title: product.title, price: product.price },
        },
        { transaction }
      );
      isCreated = true;
    }

    const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
    await cart.update({ totalItems, subtotal, lastActivityAt: new Date() }, { transaction });

    await transaction.commit();

    if (isCreated) {
      return apiResponse.created(res, result, 'Produit ajouté au panier');
    }
    return apiResponse.success(res, result, 'Quantité mise à jour');

  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.add.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const updateCartItem = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const userId     = req.user.id;
    const { itemId } = req.validatedParams || {};
    const { quantity } = req.body;

    if (quantity === 0) {
      const cart = await cartService.getOrCreateCart(userId, transaction);
      if (!cart) { await transaction.rollback(); return apiResponse.error(res, 'Panier introuvable', 404); }

      const cartItem = await CartItem.findOne({
        where: { id: itemId, cartId: cart.id }, transaction, lock: transaction.LOCK.UPDATE,
      });
      if (!cartItem) { await transaction.rollback(); return apiResponse.error(res, 'Article introuvable', 404); }

      await cartItem.destroy({ transaction });
      const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
      await cart.update({ totalItems, subtotal, lastActivityAt: new Date() }, { transaction });
      await transaction.commit();
      return apiResponse.success(res, null, 'Article retiré du panier');
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      await transaction.rollback();
      return apiResponse.error(res, 'Quantité invalide (1-100)', 400);
    }

    const cart = await cartService.getOrCreateCart(userId, transaction);
    if (!cart) { await transaction.rollback(); return apiResponse.error(res, 'Panier introuvable', 404); }

    const cartItem = await CartItem.findOne({
      where:   { id: itemId, cartId: cart.id },
      include: [{ model: Product, as: 'product' }],
      transaction,
      lock:    transaction.LOCK.UPDATE,
    });

    if (!cartItem) { await transaction.rollback(); return apiResponse.error(res, 'Article introuvable', 404); }
    if (!cartItem.product.isActive) { await transaction.rollback(); return apiResponse.error(res, 'Produit non disponible', 400); }
    if (quantity > cartItem.product.stock) {
      await transaction.rollback();
      return apiResponse.error(res, `Stock insuffisant (${cartItem.product.stock} disponible)`, 400);
    }

    await cartItem.update({ quantity, subtotal: quantity * cartItem.product.price }, { transaction });
    const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
    await cart.update({ totalItems, subtotal, lastActivityAt: new Date() }, { transaction });

    await transaction.commit();
    return apiResponse.success(res, cartItem, 'Quantité mise à jour');

  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.update_item.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const removeFromCart = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const userId     = req.user.id;
    const { itemId } = req.validatedParams || {};

    const cart = await cartService.getOrCreateCart(userId, transaction);
    if (!cart) { await transaction.rollback(); return apiResponse.error(res, 'Panier introuvable', 404); }

    const cartItem = await CartItem.findOne({
      where: { id: itemId, cartId: cart.id }, transaction, lock: transaction.LOCK.UPDATE,
    });
    if (!cartItem) { await transaction.rollback(); return apiResponse.error(res, 'Article introuvable', 404); }

    await cartItem.destroy({ transaction });
    const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
    await cart.update({ totalItems, subtotal, lastActivityAt: new Date() }, { transaction });

    await transaction.commit();
    return apiResponse.success(res, null, 'Article retiré du panier');

  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.remove_item.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const clearCart = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const cart = await cartService.getOrCreateCart(req.user.id, transaction);
    if (!cart) { await transaction.rollback(); return apiResponse.error(res, 'Panier introuvable', 404); }

    await CartItem.destroy({ where: { cartId: cart.id }, transaction });
    await cart.update({ totalItems: 0, subtotal: 0, lastActivityAt: new Date() }, { transaction });

    await transaction.commit();
    return apiResponse.success(res, null, 'Panier vidé avec succès');

  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.clear.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const getCartCount = async (req, res) => {
  try {
    const count = await cartService.getCartItemCount(req.user.id);
    return apiResponse.success(res, { count });
  } catch (error) {
    logger.error('cart.count.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const validateCart = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const cart = await cartService.getActiveCartByUserId(req.user.id);

    if (!cart || !cart.items || cart.items.length === 0) {
      await transaction.rollback();
      return apiResponse.error(res, 'Panier vide', 400);
    }

    const issues = [];

    for (const item of cart.items) {
      if (!item.product || !item.product.isActive) {
        issues.push({ itemId: item.id, productId: item.productId, issue: 'Produit non disponible' });
        await item.update({ isAvailable: false }, { transaction });
        continue;
      }
      if (item.product.stock < item.quantity) {
        issues.push({ itemId: item.id, productId: item.productId, issue: 'Stock insuffisant', requested: item.quantity, available: item.product.stock });
        await item.update({ isAvailable: false }, { transaction });
        continue;
      }
      const storedPrice  = parseInt(item.unitPrice,     10);
      const currentPrice = parseInt(item.product.price, 10);
      if (storedPrice !== currentPrice) {
        issues.push({ itemId: item.id, productId: item.productId, issue: 'Prix mis à jour', oldPrice: storedPrice, newPrice: currentPrice });
        await item.update({ unitPrice: currentPrice, subtotal: item.quantity * currentPrice, isAvailable: true }, { transaction });
        continue;
      }
      await item.update({ isAvailable: true }, { transaction });
    }

    const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
    await cart.update({ totalItems, subtotal }, { transaction });
    await transaction.commit();

    return apiResponse.success(
      res,
      { isValid: issues.length === 0, issues, cart: { totalItems, subtotal } },
      issues.length === 0 ? 'Panier valide' : 'Panier mis à jour, vérifiez les articles'
    );
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.validate.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};


const syncCartItems = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const cart = await cartService.getActiveCartByUserId(req.user.id);

    if (!cart || !cart.items || cart.items.length === 0) {
      await transaction.rollback();
      return apiResponse.success(res, { synced: 0, removed: 0 }, 'Rien à synchroniser');
    }

    let synced  = 0;
    let removed = 0;

    const phantomItems  = cart.items.filter(item => !item.product);
    const existingItems = cart.items.filter(item =>  item.product);

    if (phantomItems.length > 0) {
      await CartItem.destroy({ where: { id: phantomItems.map(i => i.id) }, transaction });
      removed = phantomItems.length;
    }

    for (const item of existingItems) {
      const isAvailable = item.product.isActive && item.product.stock >= item.quantity;
      if (item.isAvailable !== isAvailable) {
        await item.update({ isAvailable }, { transaction });
        synced++;
      }
    }

    if (removed > 0) {
      const { totalItems, subtotal } = await cartService.recalcCart(cart.id, transaction);
      await cart.update({ totalItems, subtotal, lastActivityAt: new Date() }, { transaction });
    }

    await transaction.commit();
    return apiResponse.success(res, { synced, removed }, `${synced} article(s) synchronisé(s), ${removed} article(s) supprimé(s)`);

  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    logger.error('cart.sync.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur', 500);
  }
};

module.exports = {
  getCart, addToCart, updateCartItem, removeFromCart,
  clearCart, getCartCount, validateCart, syncCartItems,
};