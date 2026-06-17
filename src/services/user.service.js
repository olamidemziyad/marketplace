'use strict';


const { Op }                    = require('sequelize');
const { User }                  = require('../models');
const logger                    = require('../utils/logger');
const createError               = require('../utils/createError');
const { getPagination, formatPage } = require('../utils/pagination');


// Champs autorisés à être modifiés par l'utilisateur lui-même
// Whitelist stricte — password, role, isSuspended ne sont jamais ici
const ALLOWED_PROFILE_FIELDS = ['name', 'emailNotificationsEnabled'];

// Attributs retournés dans les réponses publiques
const SAFE_ATTRIBUTES = [
  'id', 'name', 'email', 'role',
  'emailVerifiedAt', 'emailNotificationsEnabled',
  'twoFactorEnabled', 'isSuspended',
  'createdAt', 'updatedAt',
];

// Attributs admin — inclut quelques champs supplémentaires
const ADMIN_ATTRIBUTES = [
  ...SAFE_ATTRIBUTES,
  'loginAttempts', 'lockUntil', 'lastEmailSentAt',
];


const getProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: SAFE_ATTRIBUTES,
  });
  return user;
};


const updateProfile = async (user, payload) => {
  const allowedUpdates = {};

  for (const field of ALLOWED_PROFILE_FIELDS) {
    if (payload[field] !== undefined) {
      allowedUpdates[field] = payload[field];
    }
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw createError('Aucun champ modifiable fourni', 400, 'NO_UPDATABLE_FIELD');
  }

  await user.update(allowedUpdates);

  logger.info('user.updateProfile.success', { userId: user.id });
  return getProfile(user.id);
};


const deleteAccount = async (user) => {
  // Invalider toutes les sessions actives avant suppression
  await user.update({ refreshToken: null });

  // Soft delete — remplit deletedAt, Sequelize l'exclut des requêtes normales
  await user.destroy();

  logger.info('user.deleteAccount.success', { userId: user.id });
};


/**
 * Retourne { items, pagination: { totalItems, page, totalPages, limit } }
 * compatible avec apiResponse.paginated() dans le controller.
 *
 * @param {{ page, limit, role, isSuspended, search }} opts
 */
const listUsers = async ({ page, limit, role, isSuspended, search } = {}) => {
  const { page: safePage, limit: safeLimit, offset } = getPagination(
    { page, limit },
    20
  );

  const where = {};

  if (role)                        where.role        = role;
  if (isSuspended !== undefined)   where.isSuspended = isSuspended;

  if (search) {
    // Limité à 100 chars côté validator — double guard défensif ici
    const safeSearch = String(search).slice(0, 100);
    where[Op.or] = [
      { name:  { [Op.like]: `%${safeSearch}%` } },
      { email: { [Op.like]: `%${safeSearch}%` } },
    ];
  }

  const result = await User.findAndCountAll({
    where,
    attributes: ADMIN_ATTRIBUTES,
    order:      [['createdAt', 'DESC']],
    limit:      safeLimit,
    offset,
  });

  // compatible avec apiResponse.paginated()
  return formatPage(result, safePage, safeLimit);
};


const getUserById = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: ADMIN_ATTRIBUTES,
  });
  return user;
};


const suspendUser = async (userId) => {
  const user = await User.findByPk(userId);
  if (!user) return null;

  if (user.isSuspended) {
    throw createError('Ce compte est déjà suspendu', 400, 'ALREADY_SUSPENDED');
  }

  // Invalider toutes les sessions actives lors de la suspension
  await user.update({ isSuspended: true, refreshToken: null });

  logger.info('user.suspend.success', { targetUserId: userId });
  return getUserById(userId);
};


const unsuspendUser = async (userId) => {
  const user = await User.findByPk(userId);
  if (!user) return null;

  if (!user.isSuspended) {
    throw createError("Ce compte n'est pas suspendu", 400, 'NOT_SUSPENDED');
  }

  await user.update({ isSuspended: false });

  logger.info('user.unsuspend.success', { targetUserId: userId });
  return getUserById(userId);
};


module.exports = {
  getProfile,
  updateProfile,
  deleteAccount,
  listUsers,
  getUserById,
  suspendUser,
  unsuspendUser,
};