'use strict';

const { Op }                                          = require('sequelize');
const { User, SellerProfile, Order, Payment, Payout, sequelize, Sequelize } = require('../models');
const createError                                     = require('../utils/createError');
const { SELLER_STATUS, PAYMENT_STATUS }               = require('../utils/constants');
const { getPagination, formatPage }                   = require('../utils/pagination');

/* ------------------------------------------------------------------ */
/* Helper                                                              */
/* ------------------------------------------------------------------ */

/**
 * Échappe les caractères spéciaux MySQL LIKE : %, _, \
 */
const escapeLike = (value) =>
  String(value).replace(/[%_\\]/g, (char) => `\\${char}`);

/* ------------------------------------------------------------------ */
/* KPIs                                                                */
/* ------------------------------------------------------------------ */

const getKpis = async () => {
  const [users, sellers, orders, payments, paidOrdersAgg, pendingPayouts] = await Promise.all([
    User.count(),
    SellerProfile.count({ where: { status: SELLER_STATUS.APPROVED } }),
    Order.count(),
    Payment.count({ where: { status: PAYMENT_STATUS.SUCCESS } }),
    Order.findAll({
      where:      { status: 'paid' },
      attributes: [[Sequelize.fn('SUM', Sequelize.col('totalAmount')), 'gmv']],
      raw:        true,
    }),
    Payout.count({ where: { status: 'requested' } }),
  ]);

  const gmv = Number(paidOrdersAgg?.[0]?.gmv || 0);

  return {
    users,
    approvedSellers:    sellers,
    orders,
    successfulPayments: payments,
    gmv,
    pendingPayouts,
  };
};

/* ------------------------------------------------------------------ */
/* Sellers                                                             */
/* ------------------------------------------------------------------ */

const listPendingSellers = async () => {
  const pendingSellers = await SellerProfile.findAll({
    where:   { status: SELLER_STATUS.PENDING },
    include: [
      {
        model:      User,
        as:         'user',
        attributes: ['id', 'name', 'email', 'role', 'createdAt'],
      },
    ],
    order: [['createdAt', 'ASC']],
  });

  return { sellers: pendingSellers, count: pendingSellers.length };
};

const reviewSeller = async ({ sellerProfileId, action }) => {
  const transaction = await sequelize.transaction();
  try {
    const sellerProfile = await SellerProfile.findByPk(sellerProfileId, {
      lock:        transaction.LOCK.UPDATE,
      transaction,
    });
    if (!sellerProfile) {
      throw createError('Profil vendeur introuvable', 404, 'SELLER_PROFILE_NOT_FOUND');
    }

    const newStatus =
      action === 'approve' ? SELLER_STATUS.APPROVED : SELLER_STATUS.REJECTED;

    await sellerProfile.update({ status: newStatus }, { transaction });
    await transaction.commit();

    return {
      sellerProfile,
      message: action === 'approve' ? 'Vendeur approuvé avec succès' : 'Vendeur rejeté avec succès',
    };
  } catch (err) {
    await transaction.rollback();
    throw err;
  }
};

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const getAllOrders = async (query) => {
  const { page, limit, offset } = getPagination(query);
  const { status } = query;
  const where = status ? { status } : {};

  const result = await Order.findAndCountAll({
    where,
    limit,
    offset,
    order:    [['createdAt', 'DESC']],
    include:  [
      { model: User, as: 'buyer',  attributes: ['id', 'name', 'email'] },
      { model: User, as: 'seller', attributes: ['id', 'name', 'email'] },
    ],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

const getAllPayments = async (query) => {
  const { page, limit, offset } = getPagination(query);
  const { status, paymentMethod } = query;

  const where = {};
  if (status)        where.status        = status;
  if (paymentMethod) where.paymentMethod = paymentMethod;

  const result = await Payment.findAndCountAll({
    where,
    limit,
    offset,
    order:    [['createdAt', 'DESC']],
    include:  [
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
    ],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

/* ------------------------------------------------------------------ */
/* Payouts                                                             */
/* ------------------------------------------------------------------ */

const getAllPayouts = async (query) => {
  const { page, limit, offset } = getPagination(query);
  const { status } = query;
  const where = status ? { status } : {};

  const result = await Payout.findAndCountAll({
    where,
    limit,
    offset,
    order:    [['requestedAt', 'DESC']],
    include:  [
      { model: User, as: 'seller', attributes: ['id', 'name', 'email'] },
    ],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

const getAllUsers = async (query) => {
  const { page, limit, offset } = getPagination(query);
  const { role, search } = query;

  const where = {};
  if (role) where.role = role;
  if (search) {
    const safeSearch = escapeLike(String(search).trim());
    where[Op.or] = [
      { name:  { [Op.like]: `%${safeSearch}%` } },
      { email: { [Op.like]: `%${safeSearch}%` } },
    ];
  }

  const result = await User.findAndCountAll({
    where,
    limit,
    offset,
    order:      [['createdAt', 'DESC']],
    attributes: { exclude: ['password', 'refreshToken'] },
    include:    [
      {
        model:      SellerProfile,
        as:         'sellerProfile',
        required:   false,
        attributes: ['shopName', 'status'],
      },
    ],
    distinct: true,
  });

  return formatPage(result, page, limit);
};

module.exports = {
  getKpis,
  listPendingSellers,
  reviewSeller,
  getAllOrders,
  getAllPayments,
  getAllPayouts,
  getAllUsers,
};