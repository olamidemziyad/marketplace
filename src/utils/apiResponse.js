'use strict';



/**
 * Valide un code HTTP dans une plage autorisée.
 * @param {number} code
 * @param {number} fallback
 * @param {number} min - borne basse inclusive (ex. 200 pour les succès)
 * @param {number} max - borne haute inclusive (ex. 299 pour les succès)
 * @returns {number}
 */
const _safeStatus = (code, fallback, min = 100, max = 599) =>
  Number.isInteger(code) && code >= min && code <= max ? code : fallback;

const _safeMessage = (msg, fallback) =>
  typeof msg === 'string' && msg.trim().length > 0 ? msg.trim() : fallback;


/**
 * Réponse HTTP de succès (2xx).
 * @param {import('express').Response} res
 * @param {*}      data       - Payload à retourner (null par défaut)
 * @param {string} message    - Message humain (défaut : 'OK')
 * @param {number} statusCode - Code HTTP 2xx (défaut : 200)
 *
 * Un appel avec statusCode = 404 retombe sur 200 plutôt que d'émettre
 * { success: true } avec un status d'erreur.
 */
const success = (res, data = null, message = 'OK', statusCode = 200) => {
  const status = _safeStatus(statusCode, 200, 200, 299);
  const msg    = _safeMessage(message, 'OK');

  return res.status(status).json({
    success: true,
    message: msg,
    data,
  });
};


/**
 * Réponse HTTP 201 Created.
 * Raccourci pour éviter les appels success(res, data, msg, 201) dispersés
 * dans tous les controllers de création — source d'oubli du 201.
 *
 * @param {import('express').Response} res
 * @param {*}      data    - Ressource créée
 * @param {string} message - Message humain (défaut : 'Créé avec succès')
 */
const created = (res, data = null, message = 'Créé avec succès') => {
  const msg = _safeMessage(message, 'Créé avec succès');

  return res.status(201).json({
    success: true,
    message: msg,
    data,
  });
};


/**
 * Réponse HTTP d'erreur (4xx / 5xx).
 * @param {import('express').Response} res
 * @param {string}      message    - Message humain (défaut : 'Erreur serveur')
 * @param {number}      statusCode - Code HTTP 4xx/5xx (défaut : 500)
 * @param {object|null} details    - Détails additionnels (optionnel)
 *
 * Comportement sur `details` :
 *   - L'objet original n'est jamais muté (clonage défensif)
 *   - Si `details.errorCode` est présent, il est hissé à la racine de la
 *     réponse pour faciliter la gestion côté client, sans exposer le reste
 *     de l'objet details si celui-ci est vide après extraction.
 *
 * Un statusCode hors plage retombe sur 500.
 */
const error = (res, message = 'Erreur serveur', statusCode = 500, details = null) => {
  const status = _safeStatus(statusCode, 500, 400, 599);
  const msg    = _safeMessage(message, 'Erreur serveur');

  // Cloner pour ne jamais muter l'objet appelant
  const detailsClone = details && typeof details === 'object'
    ? { ...details }
    : null;

  const errorCode = detailsClone?.errorCode || undefined;
  if (detailsClone?.errorCode) delete detailsClone.errorCode;

  const hasDetails = detailsClone && Object.keys(detailsClone).length > 0;

  return res.status(status).json({
    success:   false,
    ...(errorCode  ? { errorCode }            : {}),
    message:   msg,
    ...(hasDetails ? { details: detailsClone } : {}),
  });
};


/**
 * Réponse HTTP paginée (2xx).
 * @param {import('express').Response} res
 * @param {Array}  items      - Tableau d'éléments (rows Sequelize)
 * @param {object} pagination - Méta-données issues de formatPage()
 *   Forme attendue : { totalItems, page, totalPages, limit }
 * @param {string} message    - Message humain (défaut : 'OK')
 * @param {number} statusCode - Code HTTP 2xx (défaut : 200)
 *
 * Pattern d'usage standard :
 *   const { page, limit, offset } = getPagination(req.query);
 *   const result = await Model.findAndCountAll({ limit, offset });
 *   const { items, ...pagination } = formatPage(result, page, limit);
 *   return apiResponse.paginated(res, items, pagination);
 */
const paginated = (res, items, pagination, message = 'OK', statusCode = 200) => {
  const status = _safeStatus(statusCode, 200, 200, 299);
  const msg    = _safeMessage(message, 'OK');

  const safeItems = Array.isArray(items) ? items : [];

  const safePagination =
    pagination && typeof pagination === 'object' && !Array.isArray(pagination)
      ? pagination
      : {};

  return res.status(status).json({
    success: true,
    message: msg,
    data: {
      items:      safeItems,
      pagination: safePagination,
    },
  });
};


module.exports = {
  success,
  created,
  error,
  paginated,
};