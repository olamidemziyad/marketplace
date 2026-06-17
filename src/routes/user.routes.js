'use strict';

const express          = require('express');
const router           = express.Router();
const rateLimit        = require('express-rate-limit');
const authMiddleware   = require('../middlewares/auth.middleware');
const authorize        = require('../middlewares/authorize');
const userController   = require('../controllers/user.controller');
const {
  validateUpdateProfile,
  validateListUsers,
  validateGetUserById,
  validateSuspendUser,
  validateUnsuspendUser,
} = require('../validators/user.validator');

// CRÉATION DE ZÉRO
// Toutes les routes nécessitent une authentification.
// Séparation claire : routes user (profil) vs routes admin (gestion users)


// Rate limiters

// Lectures profil — léger
const readLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de requêtes, réessayez dans une minute.',
  },
});

// Mutations profil — plus strict
const mutationLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             10,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de modifications, réessayez dans une minute.',
  },
});

// Actions admin — modéré
const adminLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             30,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    success: false,
    message: 'Trop de requêtes, réessayez dans une minute.',
  },
});


// Routes utilisateur — profil personnel
// Tout user authentifié peut accéder à ses propres données

// GET /users/me — voir son profil
// IMPORTANT : déclaré AVANT /users/:id
// sinon Express matche "me" comme un UUID → 400
router.get(
  '/me',
  authMiddleware,
  readLimiter,
  userController.getProfile
);

// PATCH /users/me — modifier son profil
router.patch(
  '/me',
  authMiddleware,
  mutationLimiter,
  validateUpdateProfile,
  userController.updateProfile
);

// DELETE /users/me — supprimer son compte (soft delete)
router.delete(
  '/me',
  authMiddleware,
  mutationLimiter,
  userController.deleteAccount
);


// Routes admin — gestion des utilisateurs
// Réservées aux admins uniquement

// GET /users — liste paginée avec filtres
router.get(
  '/',
  authMiddleware,
  authorize('admin'),
  adminLimiter,
  validateListUsers,
  userController.listUsers
);

// GET /users/:id — voir un user spécifique
router.get(
  '/:id',
  authMiddleware,
  authorize('admin'),
  adminLimiter,
  validateGetUserById,
  userController.getUserById
);

// PATCH /users/:id/suspend — suspendre un compte
// IMPORTANT : déclaré AVANT /:id pour éviter le conflit de matching
router.patch(
  '/:id/suspend',
  authMiddleware,
  authorize('admin'),
  adminLimiter,
  validateSuspendUser,
  userController.suspendUser
);

// PATCH /users/:id/unsuspend — réactiver un compte
router.patch(
  '/:id/unsuspend',
  authMiddleware,
  authorize('admin'),
  adminLimiter,
  validateUnsuspendUser,
  userController.unsuspendUser
);


module.exports = router;