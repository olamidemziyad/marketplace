'use strict';


const express               = require('express');
const router                = express.Router();
const rateLimit             = require('express-rate-limit');
const authMiddleware        = require('../middlewares/auth.middleware');
const authorize             = require('../middlewares/authorize');
const requireApprovedSeller = require('../middlewares/vendor.middleware');
const { getMyWallet, getMyTransactions } = require('../controllers/wallet.controller');


const readLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer plus tard.' },
});

// Express accepte router.use() pour appliquer des middlewares à toutes les routes
// du router — plus propre et sans le bug du spread

router.use(authMiddleware, authorize('seller'), requireApprovedSeller);


// GET /wallet/me — résumé du wallet + 50 dernières transactions
router.get('/me', readLimiter, getMyWallet);

// GET /wallet/me/transactions — historique paginé des transactions
router.get('/me/transactions', readLimiter, getMyTransactions);

module.exports = router;