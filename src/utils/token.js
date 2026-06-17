'use strict';

const jwt    = require('jsonwebtoken');
const logger = require('./logger');

// Si JWT_SECRET ou JWT_REFRESH_SECRET manque, le serveur ne démarre pas

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined in environment variables');
}
if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error('JWT_REFRESH_SECRET is not defined in environment variables');
}

const ACCESS_TOKEN_EXPIRES  = process.env.JWT_EXPIRES_IN         || '15m';
const REFRESH_TOKEN_EXPIRES = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

if (!process.env.JWT_EXPIRES_IN) {
  logger.warn('token.config.fallback', {
    field:   'JWT_EXPIRES_IN',
    default: ACCESS_TOKEN_EXPIRES,
  });
}
if (!process.env.JWT_REFRESH_EXPIRES_IN) {
  logger.warn('token.config.fallback', {
    field:   'JWT_REFRESH_EXPIRES_IN',
    default: REFRESH_TOKEN_EXPIRES,
  });
}


/**
 * Génère un access token court (15m par défaut)
 * Payload : { id, role }
 */
exports.generateAccessToken = (user) =>
  jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES }
  );


/**
 * Génère un refresh token long (7j par défaut)
 * Payload : { id } uniquement — clé séparée
 */
exports.generateRefreshToken = (user) =>
  jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES }
  );


/**
 * Vérifie un access token
 * @returns decoded payload ou throw
 */
exports.verifyAccessToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET);


/**
 * Vérifie un refresh token
 * @returns decoded payload ou throw
 */
exports.verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.JWT_REFRESH_SECRET);