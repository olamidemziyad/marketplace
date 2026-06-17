'use strict';


const { Op }                                              = require('sequelize');
const { Cart, CartItem, Product, ProductImage, User, SellerProfile } = require('../models');
const sequelize                                           = require('../config/database');

// Recalcule totalItems + subtotal via SUM SQL (pas de chargement en mémoire)

const recalcCart = async (cartId, transaction) => {
  const result = await CartItem.findOne({
    where:      { cartId },
    attributes: [
      [sequelize.fn('COALESCE', sequelize.fn('SUM', sequelize.col('subtotal')), 0), 'subtotal'],
      [sequelize.fn('COALESCE', sequelize.fn('SUM', sequelize.col('quantity')), 0), 'totalItems'],
    ],
    raw:         true,
    transaction,
  });

  return {
    totalItems: parseInt(result.totalItems, 10) || 0,
    subtotal:   parseInt(result.subtotal,   10) || 0,
  };
};


const getOrCreateCart = async (userId, transaction) => {
  const cart = await Cart.findOne({ where: { userId }, transaction });

  if (!cart || cart.status === 'converted') {
    return Cart.create(
      { userId, totalItems: 0, subtotal: 0, status: 'active' },
      { transaction }
    );
  }

  if (cart.expiresAt && new Date() > new Date(cart.expiresAt)) {
    await CartItem.destroy({ where: { cartId: cart.id }, transaction });
    await cart.update(
      { status: 'active', totalItems: 0, subtotal: 0, expiresAt: null, lastActivityAt: new Date() },
      { transaction }
    );
    return cart;
  }

  if (cart.status === 'abandoned') {
    await cart.update({ status: 'active' }, { transaction });
  }

  return cart;
};

// Panier complet avec items + produits. Utilisé par getCart et order checkout.

const getActiveCartByUserId = (userId) =>
  Cart.findOne({
    where: { userId, status: 'active' },
    include: [
      {
        model: CartItem,
        as:    'items',
        include: [
          {
            model:      Product,
            as:         'product',
            attributes: ['id', 'title', 'price', 'stock', 'isActive', 'sellerId'],
            include: [
              {
                model:      ProductImage,
                as:         'images',
                where:      { isPrimary: true },
                required:   false,
                attributes: ['id', 'url'],
              },
            ],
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
        ],
      },
    ],
  });

// Requête légère pour le badge panier — pas de chargement des relations

const getCartItemCount = async (userId) => {
  const cart = await Cart.findOne({
    where:      { userId },
    attributes: ['id', 'totalItems'],
  });
  return cart ? cart.totalItems : 0;
};

// Appelé par order.service après création d'une commande

const markCartAsConverted = async (cartId, transaction) => {
  const cart = await Cart.findByPk(cartId, { transaction });
  if (!cart) return null;
  await cart.update({ status: 'converted' }, { transaction });
  return cart;
};

// Utilitaire cron — marque les paniers inactifs depuis X minutes

const markAbandonedCarts = async (inactiveMinutes = 60 * 24) => {
  const cutoff = new Date(Date.now() - inactiveMinutes * 60 * 1000);

  const [updatedCount] = await Cart.update(
    { status: 'abandoned' },
    {
      where: {
        status:         'active',
        lastActivityAt: { [Op.lt]: cutoff },
      },
    }
  );

  return updatedCount;
};


module.exports = {
  recalcCart,
  getOrCreateCart,
  getActiveCartByUserId,
  getCartItemCount,
  markCartAsConverted,
  markAbandonedCarts,
};