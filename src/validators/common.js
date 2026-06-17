'use strict';


const Joi         = require('joi');
const apiResponse = require('../utils/apiResponse');


/**
 * Transforme les détails d'erreur Joi en tableau plat lisible.
 * @param {import('joi').ValidationError} error
 * @returns {{ field: string, message: string }[]}
 */
const normalizeJoiErrors = (error) =>
  (error.details || []).map((detail) => ({
    field:   detail.path.join('.') || 'value',
    message: detail.message.replace(/"/g, ''),
  }));


/**
 * Les champs non déclarés dans le schéma sont supprimés avant d'atteindre
 * le controller — empêche l'injection de champs sensibles (role, isSuspended…).
 *
 */
const JOI_OPTIONS = {
  abortEarly:   false,   // collecter toutes les erreurs en une passe
  convert:      true,    // cast automatique (string → number, etc.)
  stripUnknown: true,
};


/**
 * Middleware de validation Joi pour body, params et query.
 *
 * Résultats écrits sur :
 *
 * Les controllers doivent lire req.validatedParams et req.validatedQuery
 * plutôt que req.params et req.query pour les champs validés.
 *
 * @param {{ body?: Joi.Schema, params?: Joi.Schema, query?: Joi.Schema }} schemas
 * @returns {import('express').RequestHandler}
 */
const validateWithJoi = ({ body, params, query } = {}) => (req, res, next) => {
  const errors = [];

  if (body) {
    const { error, value } = body.validate(req.body, JOI_OPTIONS);
    if (error) errors.push(...normalizeJoiErrors(error));
    else req.body = value;
  }

  if (params) {
    // req.params peut être read-only selon l'environnement Express/Node
    const { error, value } = params.validate(req.params, JOI_OPTIONS);
    if (error) errors.push(...normalizeJoiErrors(error));
    else req.validatedParams = value;
  }

  if (query) {
    const { error, value } = query.validate(req.query, JOI_OPTIONS);
    if (error) errors.push(...normalizeJoiErrors(error));
    else req.validatedQuery = value;
  }

  if (errors.length === 0) return next();

  return apiResponse.error(res, 'Erreurs de validation', 400, {
    errorCode: 'VALIDATION_ERROR',
    errors,
  });
};


/**
 * Rejette un body vide ({}) qui produirait une mise à jour no-op silencieuse.
 *
 * Usage dans un validator PATCH :
 *   body: Joi.object({ name: Joi.string(), price: Joi.number() })
 *     .custom(requireAtLeastOneField)
 *
 * @param {object} value
 * @param {import('joi').CustomHelpers} helpers
 */
const requireAtLeastOneField = (value, helpers) => {
  if (!value || typeof value !== 'object' || Object.keys(value).length === 0) {
    return helpers.error('object.min', { limit: 1 });
  }
  return value;
};


module.exports = {
  validateWithJoi,
  normalizeJoiErrors,  // exposé pour les validators qui construisent des erreurs custom
  requireAtLeastOneField,
  JOI_OPTIONS,         // exposé pour les validators qui appellent .validate() directement
};