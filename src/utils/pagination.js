'use strict';



/**
 * Parse pagination query params.
 * @param {object} query        - req.query
 * @param {number} defaultLimit - Taille de page par défaut (défaut : 20, max : 100)
 * @returns {{ page: number, limit: number, offset: number }}
 */
const getPagination = (query = {}, defaultLimit = 20) => {
  // Borner defaultLimit entre 1 et 100
  // Un caller ne peut pas injecter un defaultLimit = 99999
  const safeDefault = Math.min(100, Math.max(1, parseInt(defaultLimit, 10) || 20));

  const page   = Math.max(1, parseInt(query.page,  10) || 1);
  const limit  = Math.min(100, Math.max(1, parseInt(query.limit, 10) || safeDefault));
  const offset = (page - 1) * limit;

  return { page, limit, offset };
};

/**
 * Formate un résultat Sequelize { count, rows } pour une réponse paginée.
 *
 *   Forme de retour — à utiliser avec apiResponse.paginated() :
 *   {
 *     totalItems : number,   ← count Sequelize
 *     page       : number,
 *     totalPages : number,
 *     limit      : number,
 *     items      : Array,    ← rows Sequelize
 *   }
 *
 * Pattern d'usage dans les controllers :
 *   const { page, limit, offset } = getPagination(req.query);
 *   const result = await Model.findAndCountAll({ limit, offset });
 *   const { items, ...pagination } = formatPage(result, page, limit);
 *   return apiResponse.paginated(res, items, pagination, 'OK');
 *
 * @param {{ count: number, rows: Array }} result
 * @param {number} page
 * @param {number} limit
 * @returns {{ totalItems: number, page: number, totalPages: number, limit: number, items: Array }}
 */
const formatPage = ({ count, rows }, page, limit) => {
  // Guard : limit ne doit jamais être 0 (division par zéro sur totalPages)
  const safeLimit = Math.max(1, limit);

  return {
    totalItems: count,
    page,
    totalPages: Math.ceil(count / safeLimit),
    limit:      safeLimit,
    items:      rows,
  };
};

module.exports = { getPagination, formatPage };