'use strict';


const bcrypt    = require('bcryptjs');
const crypto    = require('crypto');
const speakeasy = require('speakeasy');
const qrcode    = require('qrcode');

const { User, SellerProfile }  = require('../models');
const sequelize                = require('../config/database');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
}                              = require('../utils/token');
const {
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
}                              = require('../services/mailService');
const { ROLES, SELLER_STATUS } = require('../utils/constants');
const logger                   = require('../utils/logger');
const createError              = require('../utils/createError');


const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS   = 15 * 60 * 1000; // 15 min
const EMAIL_COOLDOWN_MS  = 2 * 60 * 1000;  // 2 min anti-spam
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1h


const hashPassword  = (plain)         => bcrypt.hash(plain, 12);
const comparePassword = (plain, hashed) => bcrypt.compare(plain, hashed);
const generateCryptoToken = ()        => crypto.randomBytes(32).toString('hex');

/**
 * Empêche l'exploitation des tokens si la DB est compromise.
 * SHA-256 est suffisant ici (les tokens sont déjà aléatoires — pas besoin de bcrypt).
 */
const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const isAccountLocked = (user) =>
  user.lockUntil && new Date(user.lockUntil) > new Date();

const isEmailCooldownActive = (user) => {
  if (!user.lastEmailSentAt) return false;
  return Date.now() - new Date(user.lastEmailSentAt).getTime() < EMAIL_COOLDOWN_MS;
};

/**
 * Supprime les champs sensibles avant de retourner le user au controller.
 */
const safeUser = (user) => {
  const u = user.toJSON ? user.toJSON() : { ...user };
  delete u.password;
  delete u.refreshToken;
  delete u.emailVerificationToken;
  delete u.resetPasswordToken;
  delete u.resetPasswordExpires;
  delete u.twoFactorSecret;
  delete u.loginAttempts;
  delete u.lockUntil;
  return u;
};


const register = async ({ name, email, password, role, shopName }) => {
  const normalizedRole = String(role || ROLES.BUYER).toLowerCase();

  const existing = await User.findOne({ where: { email } });
  if (existing) throw createError('Email déjà utilisé', 400, 'EMAIL_ALREADY_IN_USE');

  const hashedPassword         = await hashPassword(password);
  const emailVerificationToken = generateCryptoToken();

  const transaction = await sequelize.transaction();
  try {
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role:     normalizedRole,
      emailVerificationToken,
    }, { transaction });

    if (normalizedRole === ROLES.SELLER) {
      await SellerProfile.create({
        userId:   user.id,
        shopName,
        status:   SELLER_STATUS.PENDING,
      }, { transaction });
    }

    await transaction.commit();

    // Post-commit — fire-and-forget (ne bloque pas la réponse)
    sendVerificationEmail(user.email, emailVerificationToken, user.name)
      .catch((err) => logger.error('auth.register.send_verification.failed', { error: err.message }));

    logger.info('auth.register.success', { userId: user.id, role: normalizedRole });
    return safeUser(user);

  } catch (err) {
    if (!transaction.finished) await transaction.rollback();
    throw err;
  }
};


const login = async ({ email, password }) => {
  const user = await User.findOne({ where: { email } });
  if (!user) throw createError('Identifiants invalides', 401, 'INVALID_CREDENTIALS');

  if (user.isSuspended) {
    throw createError('Compte suspendu. Contactez le support.', 403, 'ACCOUNT_SUSPENDED');
  }

  if (isAccountLocked(user)) {
    const minutesLeft = Math.ceil((new Date(user.lockUntil) - new Date()) / 60000);
    throw createError(
      `Compte temporairement verrouillé. Réessayez dans ${minutesLeft} minute(s).`,
      429, 'ACCOUNT_LOCKED'
    );
  }

  const isMatch = await comparePassword(password, user.password);
  if (!isMatch) {
    const attempts   = user.loginAttempts + 1;
    const updateData = { loginAttempts: attempts };
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      updateData.lockUntil     = new Date(Date.now() + LOCK_DURATION_MS);
      updateData.loginAttempts = 0;
      logger.warn('auth.login.account_locked', { email });
    }
    await user.update(updateData);
    throw createError('Identifiants invalides', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.emailVerifiedAt) {
    throw createError('Email non vérifié. Consultez votre boîte mail.', 403, 'EMAIL_NOT_VERIFIED');
  }

  // 2FA activée → étape intermédiaire (pas de token encore)
  if (user.twoFactorEnabled) {
    return { twoFactorRequired: true, userId: user.id };
  }

  await user.update({ loginAttempts: 0, lockUntil: null });

  const accessToken  = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  await user.update({ refreshToken: hashToken(refreshToken) });

  logger.info('auth.login.success', { userId: user.id });
  // On retourne le token brut au client (le hash reste en DB)
  return { accessToken, refreshToken, user: safeUser(user) };
};


const logout = async (user) => {
  await user.update({ refreshToken: null });
  logger.info('auth.logout.success', { userId: user.id });
};


const refreshTokens = async (token) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    throw createError('Refresh token invalide ou expiré', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findByPk(decoded.id);

  if (!user || user.refreshToken !== hashToken(token)) {
    throw createError('Refresh token invalide', 401, 'INVALID_REFRESH_TOKEN');
  }
  if (user.isSuspended) {
    throw createError('Compte suspendu', 403, 'ACCOUNT_SUSPENDED');
  }

  const newAccessToken  = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);

  await user.update({ refreshToken: hashToken(newRefreshToken) });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};


const verifyEmail = async (token) => {
  const user = await User.findOne({ where: { emailVerificationToken: token } });
  if (!user) throw createError('Token de vérification invalide', 400, 'INVALID_VERIFICATION_TOKEN');

  if (user.emailVerifiedAt) return; // idempotent

  await user.update({ emailVerifiedAt: new Date(), emailVerificationToken: null });

  sendWelcomeEmail(user.email, user.name)
    .catch((err) => logger.error('auth.verifyEmail.send_welcome.failed', { error: err.message }));

  logger.info('auth.verifyEmail.success', { userId: user.id });
};


const resendVerificationEmail = async (email) => {
  const user = await User.findOne({ where: { email } });

  // Réponse générique — ne révèle pas si l'email existe
  if (!user || user.emailVerifiedAt) return;

  if (isEmailCooldownActive(user)) {
    throw createError('Veuillez patienter avant de renvoyer un email.', 429, 'EMAIL_RATE_LIMIT');
  }

  const emailVerificationToken = generateCryptoToken();
  await user.update({ emailVerificationToken, lastEmailSentAt: new Date() });

  sendVerificationEmail(user.email, emailVerificationToken, user.name)
    .catch((err) => logger.error('auth.resendVerification.send.failed', { error: err.message }));

  logger.info('auth.resendVerification.success', { userId: user.id });
};


const requestPasswordReset = async (email) => {
  const user = await User.findOne({ where: { email } });

  // Réponse générique — ne révèle pas si l'email existe
  if (!user) return;

  if (isEmailCooldownActive(user)) {
    throw createError('Veuillez patienter avant de faire une nouvelle demande.', 429, 'EMAIL_RATE_LIMIT');
  }

  const resetToken           = generateCryptoToken();
  const resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await user.update({
    resetPasswordToken:   hashToken(resetToken),
    resetPasswordExpires,
    lastEmailSentAt:      new Date(),
  });

  // On envoie le token brut par email (le hash reste en DB)
  sendPasswordResetEmail(user.email, resetToken)
    .catch((err) => logger.error('auth.requestPasswordReset.send.failed', { error: err.message }));

  logger.info('auth.requestPasswordReset.success', { userId: user.id });
};


const resetPassword = async ({ token, newPassword }) => {
  const user = await User.findOne({ where: { resetPasswordToken: hashToken(token) } });

  if (!user || new Date(user.resetPasswordExpires) < new Date()) {
    throw createError('Token invalide ou expiré', 400, 'INVALID_RESET_TOKEN');
  }

  const hashedPassword = await hashPassword(newPassword);

  await user.update({
    password:             hashedPassword,
    resetPasswordToken:   null,
    resetPasswordExpires: null,
    refreshToken:         null, // invalider toutes les sessions
    loginAttempts:        0,
    lockUntil:            null,
  });

  sendPasswordChangedEmail(user.email)
    .catch((err) => logger.error('auth.resetPassword.send_confirmation.failed', { error: err.message }));

  logger.info('auth.resetPassword.success', { userId: user.id });
};


const changePassword = async (user, { currentPassword, newPassword }) => {
  const isMatch = await comparePassword(currentPassword, user.password);
  if (!isMatch) throw createError('Mot de passe actuel incorrect', 400, 'WRONG_CURRENT_PASSWORD');

  const hashedPassword = await hashPassword(newPassword);
  await user.update({ password: hashedPassword, refreshToken: null });

  sendPasswordChangedEmail(user.email)
    .catch((err) => logger.error('auth.changePassword.send_confirmation.failed', { error: err.message }));

  logger.info('auth.changePassword.success', { userId: user.id });
};


const loginWith2FA = async ({ userId, code }) => {
  const user = await User.findByPk(userId);

  if (!user || !user.twoFactorEnabled) {
    throw createError('Requête invalide', 400, 'INVALID_2FA_REQUEST');
  }
  if (user.isSuspended) {
    throw createError('Compte suspendu', 403, 'ACCOUNT_SUSPENDED');
  }

  // Un user peut avoir activé la 2FA avant de vérifier son email
  // si le flux a été contourné — on bloque ici pour cohérence avec auth.middleware
  if (!user.emailVerifiedAt && user.role !== ROLES.ADMIN) {
    throw createError(
      'Veuillez vérifier votre adresse email avant de continuer.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  const isValid = speakeasy.totp.verify({
    secret:   user.twoFactorSecret,
    encoding: 'base32',
    token:    code,
    window:   1,
  });

  if (!isValid) throw createError('Code 2FA invalide', 401, 'INVALID_2FA_CODE');

  await user.update({ loginAttempts: 0, lockUntil: null });

  const accessToken  = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  await user.update({ refreshToken: hashToken(refreshToken) });

  logger.info('auth.loginWith2FA.success', { userId: user.id });
  return { accessToken, refreshToken, user: safeUser(user) };
};


const enable2FA = async (user) => {
  if (user.twoFactorEnabled) {
    throw createError('La 2FA est déjà activée', 400, '2FA_ALREADY_ENABLED');
  }

  const secret = speakeasy.generateSecret({
    name:   `MarketplaceCMR (${user.email})`,
    length: 20,
  });

  await user.update({ twoFactorSecret: secret.base32 });

  const qrCode = await qrcode.toDataURL(secret.otpauth_url);
  return { qrCode, secret: secret.base32 };
};


const verify2FA = async (user, code) => {
  if (!user.twoFactorSecret) {
    throw createError("Initialisez d'abord la 2FA via /2fa/enable", 400, '2FA_NOT_INITIALIZED');
  }
  if (user.twoFactorEnabled) {
    throw createError('La 2FA est déjà activée', 400, '2FA_ALREADY_ENABLED');
  }

  const isValid = speakeasy.totp.verify({
    secret:   user.twoFactorSecret,
    encoding: 'base32',
    token:    code,
    window:   1,
  });

  if (!isValid) throw createError('Code 2FA invalide', 400, 'INVALID_2FA_CODE');

  await user.update({ twoFactorEnabled: true });
  logger.info('auth.verify2FA.success', { userId: user.id });
};


const disable2FA = async (user, password) => {
  if (!user.twoFactorEnabled) {
    throw createError("La 2FA n'est pas activée", 400, '2FA_NOT_ENABLED');
  }

  const isMatch = await comparePassword(password, user.password);
  if (!isMatch) throw createError('Mot de passe incorrect', 400, 'WRONG_PASSWORD');

  await user.update({ twoFactorEnabled: false, twoFactorSecret: null });
  logger.info('auth.disable2FA.success', { userId: user.id });
};


module.exports = {
  safeUser,
  register,
  login,
  logout,
  refreshTokens,
  verifyEmail,
  resendVerificationEmail,
  requestPasswordReset,
  resetPassword,
  changePassword,
  loginWith2FA,
  enable2FA,
  verify2FA,
  disable2FA,
};