'use strict';

const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const APP_NAME = process.env.APP_NAME || 'Marketplace CMR';
const APP_URL = process.env.APP_URL || 'http://localhost:5000';

const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const htmlToText = (html) =>
  String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const baseTemplate = (content) => `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .header { background: #1a1a2e; padding: 24px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 22px; }
    .body { padding: 32px; color: #333333; line-height: 1.6; }
    .btn { display: inline-block; margin: 24px 0; padding: 14px 28px; background: #e94560; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px; }
    .footer { background: #f4f4f4; padding: 16px; text-align: center; font-size: 12px; color: #999999; }
    .warning { background: #fff8e1; border-left: 4px solid #f9a825; padding: 12px 16px; margin-top: 24px; font-size: 13px; color: #555; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>${escapeHtml(APP_NAME)}</h1></div>
    <div class="body">${content}</div>
    <div class="footer">© ${new Date().getFullYear()} ${escapeHtml(APP_NAME)} — Tous droits réservés</div>
  </div>
</body>
</html>
`;

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT) || 587,
  secure: process.env.MAIL_SECURE === 'true',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASSWORD,
  },
});

transporter.verify((error) => {
  if (error) {
    logger.error('mail.smtp.connection_failed', { error: error.message });
  } else {
    logger.info('mail.smtp.connected');
  }
});

const sendMail = async (mailOptions) => {
  const payload = {
    from: process.env.MAIL_FROM || process.env.MAIL_USER,
    ...mailOptions,
  };

  if (!payload.text && payload.html) {
    payload.text = htmlToText(payload.html);
  }

  try {
    const info = await transporter.sendMail(payload);
    logger.info('mail.sent', {
      to: payload.to,
      subject: payload.subject,
      messageId: info.messageId,
    });
    return info;
  } catch (error) {
    logger.error('mail.send.failed', {
      to: payload.to,
      subject: payload.subject,
      error: error.message,
    });
    throw error;
  }
};

module.exports = Object.freeze({
  APP_NAME,
  APP_URL,
  baseTemplate,
  escapeHtml,
  htmlToText,
  sendMail,
});
