'use strict';


const Joi                                  = require('joi');
const { validateWithJoi, requireAtLeastOneField } = require('./common');
const { ROLES }                            = require('../utils/constants');


const userIdParam = Joi.object({
  id: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.empty': "L'ID utilisateur est requis",
    'any.required': "L'ID utilisateur est requis",
    'string.guid':  "L'ID utilisateur doit être un UUID valide",
  }),
});


// GET /users — liste admin avec filtres
const listUsersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional().messages({
    'number.min': 'page doit être un entier positif',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'limit doit être entre 1 et 100',
    'number.max': 'limit doit être entre 1 et 100',
  }),
  // Si les rôles changent dans constants.js, le validator se met à jour automatiquement
  role: Joi.string()
    .valid(...Object.values(ROLES))
    .optional()
    .messages({ 'any.only': `role invalide — valeurs acceptées : ${Object.values(ROLES).join(', ')}` }),
  isSuspended: Joi.boolean().optional(),
  search: Joi.string().trim().max(100).optional().messages({
    'string.max': 'La recherche ne peut pas dépasser 100 caractères',
  }),
});


// PATCH /users/me — modifier son propre profil
// Seuls name et emailNotificationsEnabled sont modifiables
// Aligné avec ALLOWED_PROFILE_FIELDS dans user.service.js
const updateProfileBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional().messages({
    'string.min': 'Le nom doit contenir entre 2 et 100 caractères',
    'string.max': 'Le nom doit contenir entre 2 et 100 caractères',
  }),
  emailNotificationsEnabled: Joi.boolean().optional().messages({
    'boolean.base': 'emailNotificationsEnabled doit être un booléen',
  }),
})
  // runtimes Joi de la même façon — et s'intègre avec le pattern commun du projet
  .custom(requireAtLeastOneField)
  .messages({
    'object.min': 'Aucun champ modifiable fourni',
  });


module.exports = {
  // PATCH /users/me
  validateUpdateProfile: validateWithJoi({ body: updateProfileBodySchema }),

  // GET /users (admin)
  validateListUsers: validateWithJoi({ query: listUsersQuerySchema }),

  // GET /users/:id (admin)
  validateGetUserById: validateWithJoi({ params: userIdParam }),

  // PATCH /users/:id/suspend (admin)
  validateSuspendUser: validateWithJoi({ params: userIdParam }),

  // PATCH /users/:id/unsuspend (admin)
  validateUnsuspendUser: validateWithJoi({ params: userIdParam }),
};