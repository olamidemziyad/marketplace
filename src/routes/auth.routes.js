'use strict';

// ERR_ERL_KEY_GEN_IPV6 — keyGenerator utilisait req.ip directement

const express                   = require('express');
const router                    = express.Router();
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const authController            = require('../controllers/auth.controller');
const authenticate              = require('../middlewares/auth.middleware');
const { auth: authValidators }  = require('../validators');


// Strict : register, login, 2FA, reset password (10 req / 15 min par IP+path)
const strictLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             10,
  keyGenerator:    (req) => `${ipKeyGenerator(req)}:${req.path}`,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         'Trop de tentatives, réessayez dans 15 minutes.',
});

// Souple : resend email, refresh token (15 req / 15 min par IP+path)
const softLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             15,
  keyGenerator:    (req) => `${ipKeyGenerator(req)}:${req.path}`,
  standardHeaders: true,
  legacyHeaders:   false,
  message:         'Trop de requêtes, réessayez plus tard.',
});


router.post('/register',
  strictLimiter,
  authValidators.registerValidation,
  authController.register
);

router.post('/login',
  strictLimiter,
  authValidators.loginValidation,
  authController.login
);

router.post('/refresh-token',
  softLimiter,
  authValidators.refreshTokenValidation,
  authController.refreshToken
);

router.get('/verify-email',
  authValidators.verifyEmailValidation,
  authController.verifyEmail
);

router.post('/resend-verification',
  softLimiter,
  authValidators.resendVerificationValidation,
  authController.resendVerificationEmail
);

router.post('/forgot-password',
  strictLimiter,
  authValidators.requestPasswordResetValidation,
  authController.requestPasswordReset
);

router.post('/reset-password',
  strictLimiter,
  authValidators.resetPasswordValidation,
  authController.resetPassword
);

// 2FA — étape intermédiaire après login (pas d'authenticate ici — pas encore de token)
router.post('/2fa/login',
  strictLimiter,
  authValidators.loginWith2FAValidation,
  authController.loginWith2FA
);


router.post('/logout',
  authenticate,
  authController.logout
);

router.post('/change-password',
  authenticate,
  authValidators.changePasswordValidation,
  authController.changePassword
);

router.post('/2fa/enable',
  authenticate,
  authController.enable2FA
);

router.post('/2fa/verify',
  authenticate,
  authValidators.verify2FAValidation,
  authController.verify2FA
);

router.post('/2fa/disable',
  authenticate,
  authValidators.disable2FAValidation,
  authController.disable2FA
);

module.exports = router;