'use strict';

const apiResponse     = require('../utils/apiResponse');
const logger          = require('../utils/logger');
const searchService   = require('../services/search.service');

/**
 * GET /search/products
 */
const searchProducts = async (req, res) => {
  try {
    const data = await searchService.searchProducts(req.query);
    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('search.products.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

/**
 * GET /search/suggestions
 */
const getSuggestions = async (req, res) => {
  try {
    const suggestions = await searchService.searchSuggestions({
      q:     req.query.q,
      limit: req.query.limit,
    });
    return apiResponse.success(res, { suggestions, count: suggestions.length });
  } catch (error) {
    logger.error('search.suggestions.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

module.exports = {
  searchProducts,
  getSuggestions,
};