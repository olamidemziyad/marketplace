'use strict';

const Joi = require('joi');

/**
 * GET /reviews/me
 */
const listMyReviews = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1).messages({
      'number.base': 'page doit etre un nombre entier',
      'number.min': 'page doit etre au moins 1',
    }),
    limit: Joi.number().integer().min(1).max(100).default(20).messages({
      'number.base': 'limit doit etre un nombre entier',
      'number.min': 'limit doit etre au moins 1',
      'number.max': 'limit ne peut pas depasser 100',
    }),
  }),
};

/**
 * GET /reviews/product/:productId
 */
const listProductReviews = {
  params: Joi.object({
    productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
      'string.guid': 'productId doit être un UUID valide',
      'any.required': 'productId est obligatoire',
    }),
  }),
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1).messages({
      'number.base': 'page doit être un nombre entier',
      'number.min': 'page doit être au moins 1',
    }),
    limit: Joi.number().integer().min(1).max(100).default(20).messages({
      'number.base': 'limit doit être un nombre entier',
      'number.min': 'limit doit être au moins 1',
      'number.max': 'limit ne peut pas dépasser 100',
    }),
    includeHidden: Joi.boolean().default(false),
  }),
};

/**
 * POST /reviews  (upsert — buyer)
 */
const upsertReview = {
  body: Joi.object({
    productId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
      'string.guid': 'productId doit être un UUID valide',
      'any.required': 'productId est obligatoire',
    }),
    rating: Joi.number().integer().min(1).max(5).required().messages({
      'number.base': 'rating doit être un entier',
      'number.integer': 'rating doit être un entier',
      'number.min': 'rating doit être compris entre 1 et 5',
      'number.max': 'rating doit être compris entre 1 et 5',
      'any.required': 'rating est obligatoire',
    }),
    comment: Joi.string().max(2000).allow('', null).optional().messages({
      'string.max': 'Le commentaire ne peut pas dépasser 2000 caractères',
    }),
  }),
};

/**
 * DELETE /reviews/:reviewId
 */
const deleteReview = {
  params: Joi.object({
    reviewId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
      'string.guid': 'reviewId doit être un UUID valide',
      'any.required': 'reviewId est obligatoire',
    }),
  }),
};

/**
 * PATCH /reviews/:reviewId/moderate  (admin)
 */
const moderateReview = {
  params: Joi.object({
    reviewId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
      'string.guid': 'reviewId doit être un UUID valide',
      'any.required': 'reviewId est obligatoire',
    }),
  }),
  body: Joi.object({
    isVisible: Joi.boolean().required().messages({
      'boolean.base': 'isVisible doit être un booléen',
      'any.required': 'isVisible est obligatoire',
    }),
    moderationReason: Joi.string().max(500).allow('', null).optional().messages({
      'string.max': 'moderationReason ne peut pas dépasser 500 caractères',
    }),
  }),
};

module.exports = {
  listMyReviews,
  listProductReviews,
  upsertReview,
  deleteReview,
  moderateReview,
};
