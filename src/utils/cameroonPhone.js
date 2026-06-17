'use strict';

const Joi = require('joi');


const CM_COUNTRY_CODE = '237';

/**
 * Numéros mobiles camerounais uniquement (6XXXXXXXX).
 * Les numéros fixes (2XX XXX XXX) ne sont volontairement pas supportés :
 * la marketplace cible exclusivement les comptes mobiles (Orange, MTN, Camtel Mobile).
 * À réévaluer si des vendeurs/clients avec lignes fixes doivent être onboardés.
 */
const CM_LOCAL_MOBILE_REGEX = /^6\d{8}$/;
const CM_E164_REGEX         = /^2376\d{8}$/;


/**
 * Retourne uniquement les chiffres d'une valeur quelconque.
 * Gère correctement les valeurs null/undefined sans éliminer les falsy numériques.
 * @param {*} value
 * @returns {string}
 */
const digitsOnly = (value) =>
  String(value == null ? '' : value).replace(/\D/g, '');


/**
 * Normalise un numéro de téléphone camerounais en format E.164 sans le `+`
 * (ex. : "2376XXXXXXXX").
 * Formats d'entrée acceptés :
 *   - Local mobile  : 6XXXXXXXX
 *   - E.164 sans +  : 2376XXXXXXXX
 *   - Préfixe 00    : 002376XXXXXXXX
 *   - E.164 avec +  : +2376XXXXXXXX  (le + est strippé par digitsOnly)
 *
 * @param {*} value - Numéro brut (string, number, etc.)
 * @returns {string|null} Numéro normalisé ou null si invalide
 */
const normalizeCameroonPhone = (value) => {
  const digits = digitsOnly(value);
  if (!digits) return null;

  // Déjà au format E.164 (sans +)
  if (CM_E164_REGEX.test(digits)) {
    return digits;
  }

  // Format local mobile
  if (CM_LOCAL_MOBILE_REGEX.test(digits)) {
    return `${CM_COUNTRY_CODE}${digits}`;
  }

  // Préfixe international 00237…
  if (digits.startsWith(`00${CM_COUNTRY_CODE}`)) {
    const normalized = digits.slice(2);
    if (CM_E164_REGEX.test(normalized)) {
      return normalized;
    }
  }

  return null;
};

/**
 * Vérifie si une valeur est un numéro de téléphone camerounais valide.
 * @param {*} value
 * @returns {boolean}
 */
const isValidCameroonPhone = (value) => Boolean(normalizeCameroonPhone(value));

/**
 * Retourne le numéro au format international `+237XXXXXXXXX`,
 * ou null si le numéro est invalide.
 * @param {*} value
 * @returns {string|null}
 */
const formatCameroonPhone = (value) => {
  const normalized = normalizeCameroonPhone(value);
  if (!normalized) return null;
  return `+${normalized}`;
};


/**
 * Validateur Joi réutilisable pour les numéros camerounais.
 * Normalise automatiquement la valeur en E.164 sans `+` en cas de succès.
 *
 * Usage dans un schéma Joi :
 *   phone: joiCameroonPhone().required()
 *   phone: joiCameroonPhone().optional()
 */
const joiCameroonPhone = () =>
  Joi.string().custom((value, helpers) => {
    const normalized = normalizeCameroonPhone(value);
    if (!normalized) {
      return helpers.error('any.invalid');
    }
    return normalized; // la valeur validée est déjà normalisée
  }, 'Cameroon phone validation').messages({
    'any.invalid': '{{#label}} doit être un numéro de téléphone camerounais valide (ex. : 6XXXXXXXX ou +2376XXXXXXXX)',
  });


module.exports = {
  normalizeCameroonPhone,
  isValidCameroonPhone,
  formatCameroonPhone,
  joiCameroonPhone,
};
