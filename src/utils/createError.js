'use strict';


/**
 * Crée une erreur HTTP typée à lancer depuis les services.
 * Le error.middleware.js est chargé de la capturer et d'appeler apiResponse.error().
 *
 * @param {string}      message    - Message humain lisible (obligatoire)
 * @param {number}      statusCode - Code HTTP 4xx/5xx (défaut : 400)
 *   pour éviter qu'un code invalide (ex. 0, 999) soit renvoyé au client.
 * @param {string|null} errorCode  - Code métier machine-readable (ex : 'USER_NOT_FOUND')
 *   Attaché à l'erreur uniquement si c'est une string non vide.
 * @returns {Error}
 *
 * Usage dans un service :
 *   throw createError('Utilisateur introuvable', 404, 'USER_NOT_FOUND');
 *   throw createError('Données invalides', 422, 'VALIDATION_FAILED');
 *   throw createError('Non autorisé', 403);
 */
const createError = (message, statusCode = 400, errorCode = null) => {
  // Guard message : garantit que l'erreur a toujours un message lisible
  const safeMessage =
    typeof message === 'string' && message.trim().length > 0
      ? message.trim()
      : 'Une erreur est survenue';

  // pour des erreurs métier. Hors plage → fallback 400.
  const safeStatus =
    Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599
      ? statusCode
      : 400;

  const error = new Error(safeMessage);
  error.statusCode = safeStatus;

  // Guard errorCode : attaché uniquement si c'est une string non vide
  if (typeof errorCode === 'string' && errorCode.trim().length > 0) {
    error.errorCode = errorCode.trim();
  }

  return error;
};

module.exports = createError;