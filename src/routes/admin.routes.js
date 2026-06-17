'use strict';


const express        = require('express');
const router         = express.Router();
const rateLimit      = require('express-rate-limit');
const authMiddleware = require('../middlewares/auth.middleware');
const authorize      = require('../middlewares/authorize');
const {
  validateReviewSeller,
  validateGetAllOrders,
  validateGetAllPayments,
  validateGetAllPayouts,
  validateGetAllUsers,
} = require('../validators/admin.validator');
const {
  getKpis,
  listPendingSellers,
  reviewSeller,
  getAllOrders,
  getAllPayments,
  getAllPayouts,
  getAllUsers,
} = require('../controllers/admin.controller');


const readLimiter = rateLimit({
  windowMs:        60 * 1000,
  max:             60,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de requêtes, veuillez réessayer dans une minute.' },
});

const mutationLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             30,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, message: 'Trop de tentatives, veuillez réessayer plus tard.' },
});


router.use(authMiddleware, authorize('admin'));


router.get('/kpis',            readLimiter, getKpis);
router.get('/sellers/pending', readLimiter, listPendingSellers);

router.patch(
  '/sellers/:sellerProfileId/review',
  mutationLimiter,
  validateReviewSeller,
  reviewSeller
);

router.get('/orders',   readLimiter, validateGetAllOrders,   getAllOrders);
router.get('/payments', readLimiter, validateGetAllPayments, getAllPayments);
router.get('/payouts',  readLimiter, validateGetAllPayouts,  getAllPayouts);
router.get('/users',    readLimiter, validateGetAllUsers,    getAllUsers);

module.exports = router;