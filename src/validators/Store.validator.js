'use strict';

const Joi = require('joi');

const upsertStoreSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).optional(),

  slug: Joi.string()
    .trim()
    .lowercase()
    .min(2)
    .max(140)
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional()
    .messages({
      'string.pattern.base':
        'Le slug ne peut contenir que des lettres minuscules, des chiffres et des tirets.',
    }),

  description: Joi.string().trim().max(2000).allow('', null).optional(),

  logoUrl: Joi.string().uri().max(2048).allow('', null).optional().messages({
    'string.uri': 'logoUrl doit être une URL valide.',
  }),

  bannerUrl: Joi.string().uri().max(2048).allow('', null).optional().messages({
    'string.uri': 'bannerUrl doit être une URL valide.',
  }),

  isActive: Joi.boolean().optional(),

  metadata: Joi.object().allow(null).optional(),
}).options({ stripUnknown: true });

const validateUpsertStore = (req, res, next) => {
  const { error, value } = upsertStoreSchema.validate(req.body, {
    abortEarly: false,
  });

  if (error) {
    const messages = error.details.map((d) => d.message).join(', ');
    return res.status(400).json({
      success: false,
      message: messages,
    });
  }

  req.body = value;
  return next();
};

module.exports = { validateUpsertStore };