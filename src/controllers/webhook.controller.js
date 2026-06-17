'use strict';

const webhookService             = require('../services/webhook.service');
const { validatePawapayWebhook } = require('../validators/webhook.validator');
const apiResponse                = require('../utils/apiResponse');
const logger                     = require('../utils/logger');


const handlePawapayWebhook = async (req, res) => {
  try {
    // Si req.body est un Buffer (raw body middleware), on skip la validation Joi
    // car la vérification HMAC dans le service opère sur le rawBody.
    // La validation Joi s'applique uniquement quand le body est déjà parsé en objet.
    if (!Buffer.isBuffer(req.body)) {
      const { error } = validatePawapayWebhook(req.body);
      if (error) {
        return apiResponse.error(res, error.details[0].message, 400);
      }
    }

    const { result } = await webhookService.handlePawapayWebhookService(req);

    if (result === 'already_processed') {
      return apiResponse.success(res, null, 'Webhook already processed');
    }

    if (result === 'not_found') {
      return apiResponse.success(res, null, 'Transaction not found');
    }

    return apiResponse.success(res, null, 'PawaPay Webhook processed successfully');

  } catch (error) {
    logger.error('webhook.pawapay.failed', {
      error:     error.message,
      requestId: req.requestId,
    });

    return apiResponse.error(
      res,
      error.statusCode ? error.message : 'Erreur de traitement du webhook',
      error.statusCode || 500,
    );
  }
};

module.exports = { handlePawapayWebhook };