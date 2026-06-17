'use strict';


const express    = require('express');
const router     = express.Router();
const rateLimit  = require('express-rate-limit');
const {
  searchProductsValidation,
  searchSuggestionsValidation,
} = require('../validators/search.validator');
const {
  searchProducts,
  getSuggestions,
} = require('../controllers/search.controller');


// Recherche produits : 60 req / 1 min par IP
const searchLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         { success: false, message: 'Trop de requêtes, veuillez réessayer dans une minute.' },
});

// Suggestions (autocomplete) : 120 req / 1 min par IP
// Appelée à chaque frappe clavier — fenêtre plus permissive
const suggestionsLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             120,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         { success: false, message: 'Trop de requêtes, veuillez réessayer dans une minute.' },
});


// GET /search/products — public, recherche paginée avec filtres
router.get(
  '/products',
  searchLimiter,
  searchProductsValidation,
  searchProducts
);

// GET /search/suggestions — public, autocomplete sur les titres
router.get(
  '/suggestions',
  suggestionsLimiter,
  searchSuggestionsValidation,
  getSuggestions
);

module.exports = router;