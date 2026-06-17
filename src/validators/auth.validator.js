'use strict';


const Joi = require('joi');
const { validateWithJoi } = require('./common');
const { ROLES }           = require('../utils/constants');


const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required().messages({
    'string.empty': 'Le nom est requis',
    'any.required': 'Le nom est requis',
    'string.min':   'Le nom doit contenir entre 2 et 120 caractères',
    'string.max':   'Le nom doit contenir entre 2 et 120 caractères',
  }),
  email: Joi.string().trim().email().required().messages({
    'string.empty': "L'email est requis",
    'any.required': "L'email est requis",
    'string.email': 'Email invalide',
  }),
  password: Joi.string().min(6).max(128).required().messages({
    'string.empty': 'Le mot de passe est requis',
    'any.required': 'Le mot de passe est requis',
    'string.min':   'Le mot de passe doit contenir entre 6 et 128 caractères',
    'string.max':   'Le mot de passe doit contenir entre 6 et 128 caractères',
  }),
  role: Joi.string()
    .valid(ROLES.BUYER, ROLES.SELLER)
    .optional()
    .messages({ 'any.only': 'Rôle invalide' }),
  shopName: Joi.string().trim().min(2).max(120).optional().messages({
    'string.base': 'shopName doit être une chaîne',
    'string.min':  'shopName doit contenir entre 2 et 120 caractères',
    'string.max':  'shopName doit contenir entre 2 et 120 caractères',
  }),
}).custom((value, helpers) => {
  const role = String(value.role || ROLES.BUYER).toLowerCase();
  if (role === ROLES.SELLER && !value.shopName) {
    return helpers.message('shopName est requis pour un vendeur');
  }
  return value;
});


const loginSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    'string.empty': "L'email est requis",
    'any.required': "L'email est requis",
    'string.email': 'Email invalide',
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Le mot de passe est requis',
    'any.required': 'Le mot de passe est requis',
  }),
});


const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required().messages({
    'string.empty': 'Le refresh token est requis',
    'any.required': 'Le refresh token est requis',
  }),
});


const verifyEmailSchema = Joi.object({
  token: Joi.string().required().messages({
    'string.empty': 'Le token de vérification est requis',
    'any.required': 'Le token de vérification est requis',
  }),
});


const resendVerificationSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    'string.empty': "L'email est requis",
    'any.required': "L'email est requis",
    'string.email': 'Email invalide',
  }),
});


const requestPasswordResetSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    'string.empty': "L'email est requis",
    'any.required': "L'email est requis",
    'string.email': 'Email invalide',
  }),
});


const resetPasswordSchema = Joi.object({
  token: Joi.string().required().messages({
    'string.empty': 'Le token est requis',
    'any.required': 'Le token est requis',
  }),
  newPassword: Joi.string().min(6).max(128).required().messages({
    'string.empty': 'Le nouveau mot de passe est requis',
    'any.required': 'Le nouveau mot de passe est requis',
    'string.min':   'Le mot de passe doit contenir entre 6 et 128 caractères',
    'string.max':   'Le mot de passe doit contenir entre 6 et 128 caractères',
  }),
});


const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    'string.empty': 'Le mot de passe actuel est requis',
    'any.required': 'Le mot de passe actuel est requis',
  }),
  newPassword: Joi.string().min(6).max(128).required().messages({
    'string.empty': 'Le nouveau mot de passe est requis',
    'any.required': 'Le nouveau mot de passe est requis',
    'string.min':   'Le mot de passe doit contenir entre 6 et 128 caractères',
    'string.max':   'Le mot de passe doit contenir entre 6 et 128 caractères',
  }),
}).custom((value, helpers) => {
  if (value.currentPassword === value.newPassword) {
    return helpers.message("Le nouveau mot de passe doit être différent de l'ancien");
  }
  return value;
});


const loginWith2FASchema = Joi.object({
  userId: Joi.string().uuid().required().messages({
    'string.empty': "L'identifiant utilisateur est requis",
    'any.required': "L'identifiant utilisateur est requis",
    'string.guid':  'Identifiant utilisateur invalide',
  }),
  code: Joi.string().length(6).pattern(/^\d{6}$/).required().messages({
    'string.empty':        'Le code 2FA est requis',
    'any.required':        'Le code 2FA est requis',
    'string.length':       'Le code 2FA doit contenir exactement 6 chiffres',
    'string.pattern.base': 'Le code 2FA doit contenir uniquement des chiffres',
  }),
});


const verify2FASchema = Joi.object({
  code: Joi.string().length(6).pattern(/^\d{6}$/).required().messages({
    'string.empty':        'Le code 2FA est requis',
    'any.required':        'Le code 2FA est requis',
    'string.length':       'Le code 2FA doit contenir exactement 6 chiffres',
    'string.pattern.base': 'Le code 2FA doit contenir uniquement des chiffres',
  }),
});


const disable2FASchema = Joi.object({
  password: Joi.string().required().messages({
    'string.empty': 'Le mot de passe est requis pour désactiver la 2FA',
    'any.required': 'Le mot de passe est requis pour désactiver la 2FA',
  }),
});

// → ReferenceError au require() → serveur ne démarrait pas

module.exports = {
  registerValidation:             validateWithJoi({ body: registerSchema }),
  loginValidation:                validateWithJoi({ body: loginSchema }),
  refreshTokenValidation:         validateWithJoi({ body: refreshTokenSchema }),
  verifyEmailValidation:          validateWithJoi({ query: verifyEmailSchema }),
  resendVerificationValidation:   validateWithJoi({ body: resendVerificationSchema }),
  requestPasswordResetValidation: validateWithJoi({ body: requestPasswordResetSchema }),
  resetPasswordValidation:        validateWithJoi({ body: resetPasswordSchema }),
  changePasswordValidation:       validateWithJoi({ body: changePasswordSchema }),
  loginWith2FAValidation:         validateWithJoi({ body: loginWith2FASchema }),
  verify2FAValidation:            validateWithJoi({ body: verify2FASchema }),
  disable2FAValidation:           validateWithJoi({ body: disable2FASchema }),
};