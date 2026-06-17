'use strict';


const {
  APP_NAME,
  APP_URL,
  baseTemplate,
  escapeHtml,
  sendMail,
} = require('./mailTransport');
const logger = require('../utils/logger');

// directement dans la fonction. Si FRONTEND_URL est absent, le lien de reset
// pointe vers l'URL de l'API (APP_URL) et l'utilisateur atterrit sur une API
// REST au lieu d'un formulaire de réinitialisation.
// Priorité : FRONTEND_URL > première entrée de FRONTEND_URLS > APP_URL (fallback)

const resolveFrontendUrl = () => {
  if (process.env.FRONTEND_URL) return process.env.FRONTEND_URL.trim();

  const csvUrls = (process.env.FRONTEND_URLS || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (csvUrls.length > 0) return csvUrls[0];

  // Fallback sur APP_URL — acceptable en dev, dangereux en prod
  if (process.env.NODE_ENV === 'production') {
    logger.warn('mailService.frontend_url.missing', {
      message:
        'FRONTEND_URL et FRONTEND_URLS sont absents — les liens email (reset password, etc.) ' +
        'pointent vers APP_URL au lieu du frontend. Les utilisateurs verront une réponse API.',
    });
  }

  return APP_URL;
};

const FRONTEND_URL = resolveFrontendUrl();

// Lien vers l'API (intention correcte : /api/auth/verify-email traite le token)

exports.sendVerificationEmail = async (email, token, name = null) => {
  const link     = `${APP_URL}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  const safeName = name ? escapeHtml(name) : null;
  const greeting = safeName ? `Bonjour <strong>${safeName}</strong>,` : 'Bonjour,';

  const html = baseTemplate(`
    <h2>Vérifiez votre adresse email</h2>
    <p>${greeting}</p>
    <p>Merci de vous être inscrit sur <strong>${escapeHtml(APP_NAME)}</strong>. Cliquez sur le bouton ci-dessous pour activer votre compte :</p>
    <a href="${link}" class="btn">Vérifier mon email</a>
    <p>Ou copiez ce lien dans votre navigateur :</p>
    <p style="word-break:break-all; font-size:13px; color:#666;">${link}</p>
    <div class="warning">Ce lien est valable <strong>24 heures</strong>. Si vous n'avez pas créé de compte, ignorez cet email.</div>
  `);

  return sendMail({
    to:      email,
    subject: `[${APP_NAME}] Vérifiez votre adresse email`,
    text:    `${name ? `Bonjour ${name},\n\n` : ''}Vérifiez votre email en cliquant sur ce lien : ${link}`,
    html,
  });
};


exports.sendPasswordResetEmail = async (email, token) => {
  // FRONTEND_URL résolu à l'initialisation du module — cohérent et tracé
  const resetLink = `${FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;

  const html = baseTemplate(`
    <h2>Réinitialisation de votre mot de passe</h2>
    <p>Bonjour,</p>
    <p>Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous :</p>
    <a href="${resetLink}" class="btn">Réinitialiser mon mot de passe</a>
    <p>Ou copiez ce lien dans votre navigateur :</p>
    <p style="word-break:break-all; font-size:13px; color:#666;">${resetLink}</p>
    <div class="warning">Ce lien expire dans <strong>1 heure</strong>. Si vous n'avez pas fait cette demande, ignorez cet email.</div>
  `);

  return sendMail({
    to:      email,
    subject: `[${APP_NAME}] Réinitialisation de votre mot de passe`,
    text:    `Réinitialisez votre mot de passe en cliquant sur ce lien : ${resetLink}`,
    html,
  });
};


exports.sendPasswordChangedEmail = async (email) => {
  const html = baseTemplate(`
    <h2>Mot de passe modifié</h2>
    <p>Bonjour,</p>
    <p>Votre mot de passe a été modifié avec succès.</p>
    <div class="warning">Si vous n'êtes pas à l'origine de cette modification, contactez immédiatement notre support et changez votre mot de passe.</div>
  `);

  return sendMail({
    to:      email,
    subject: `[${APP_NAME}] Votre mot de passe a été modifié`,
    text:    "Votre mot de passe a été modifié. Si ce n'est pas vous, contactez le support.",
    html,
  });
};


exports.sendWelcomeEmail = async (email, name) => {
  const safeName = escapeHtml(name || '');

  const html = baseTemplate(`
    <h2>Bienvenue sur ${escapeHtml(APP_NAME)} !</h2>
    <p>Bonjour <strong>${safeName}</strong>,</p>
    <p>Votre compte est maintenant actif. Vous pouvez vous connecter et commencer à utiliser la plateforme.</p>
    <div class="warning" style="background:#e8f5e9; border-color:#43a047;">
      Compte vérifié et actif.
    </div>
  `);

  return sendMail({
    to:      email,
    subject: `[${APP_NAME}] Bienvenue !`,
    text:    `Bonjour ${name || ''}, votre compte est actif. Bonne utilisation !`,
    html,
  });
};