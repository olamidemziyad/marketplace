'use strict';


const apiResponse = require('../utils/apiResponse');
const logger      = require('../utils/logger');
const authService = require('../services/auth.service');

// Helper : propager les erreurs métier du service ou retourner un 500 générique
const handleError = (res, error, logKey) => {
  if (error.statusCode) {
    return apiResponse.error(
      res,
      error.message,
      error.statusCode,
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
  logger.error(logKey, { error: error.message });
  return apiResponse.error(res, 'Erreur serveur', 500);
};


exports.register = async (req, res) => {
  try {
    const { name, email, password, role, shopName } = req.body;
    const user = await authService.register({ name, email, password, role, shopName });

    return apiResponse.created(
      res,
      { user },
      'Inscription réussie. Vérifiez votre email pour activer votre compte.'
    );
  } catch (error) {
    return handleError(res, error, 'auth.register.failed');
  }
};


exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });

    // 2FA requise → réponse intermédiaire sans token
    if (result.twoFactorRequired) {
      return apiResponse.success(res, result, 'Code 2FA requis');
    }

    return apiResponse.success(res, result, 'Connexion réussie');
  } catch (error) {
    return handleError(res, error, 'auth.login.failed');
  }
};


exports.logout = async (req, res) => {
  try {
    await authService.logout(req.user);
    return apiResponse.success(res, null, 'Déconnexion réussie');
  } catch (error) {
    return handleError(res, error, 'auth.logout.failed');
  }
};


exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const tokens = await authService.refreshTokens(refreshToken);
    return apiResponse.success(res, tokens, 'Token renouvelé');
  } catch (error) {
    return handleError(res, error, 'auth.refreshToken.failed');
  }
};


exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    await authService.verifyEmail(token);
    return apiResponse.success(res, null, 'Email vérifié avec succès');
  } catch (error) {
    return handleError(res, error, 'auth.verifyEmail.failed');
  }
};


exports.resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;
    await authService.resendVerificationEmail(email);
    return apiResponse.success(
      res,
      null,
      "Si cet email existe et n'est pas encore vérifié, un email a été envoyé."
    );
  } catch (error) {
    return handleError(res, error, 'auth.resendVerification.failed');
  }
};


exports.requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;
    await authService.requestPasswordReset(email);
    return apiResponse.success(
      res,
      null,
      'Si cet email existe, un lien de réinitialisation a été envoyé.'
    );
  } catch (error) {
    return handleError(res, error, 'auth.requestPasswordReset.failed');
  }
};


exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    await authService.resetPassword({ token, newPassword });
    return apiResponse.success(res, null, 'Mot de passe réinitialisé avec succès');
  } catch (error) {
    return handleError(res, error, 'auth.resetPassword.failed');
  }
};


exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user, { currentPassword, newPassword });
    return apiResponse.success(res, null, 'Mot de passe modifié avec succès');
  } catch (error) {
    return handleError(res, error, 'auth.changePassword.failed');
  }
};


exports.loginWith2FA = async (req, res) => {
  try {
    const { userId, code } = req.body;
    const result = await authService.loginWith2FA({ userId, code });
    return apiResponse.success(res, result, 'Connexion 2FA réussie');
  } catch (error) {
    return handleError(res, error, 'auth.loginWith2FA.failed');
  }
};


exports.enable2FA = async (req, res) => {
  try {
    const result = await authService.enable2FA(req.user);
    return apiResponse.success(
      res,
      result,
      'Scannez le QR code avec votre application 2FA puis confirmez avec /2fa/verify'
    );
  } catch (error) {
    return handleError(res, error, 'auth.enable2FA.failed');
  }
};


exports.verify2FA = async (req, res) => {
  try {
    const { code } = req.body;
    await authService.verify2FA(req.user, code);
    return apiResponse.success(res, null, '2FA activée avec succès');
  } catch (error) {
    return handleError(res, error, 'auth.verify2FA.failed');
  }
};


exports.disable2FA = async (req, res) => {
  try {
    const { password } = req.body;
    await authService.disable2FA(req.user, password);
    return apiResponse.success(res, null, '2FA désactivée avec succès');
  } catch (error) {
    return handleError(res, error, 'auth.disable2FA.failed');
  }
};