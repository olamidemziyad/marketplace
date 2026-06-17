'use strict';

const Joi                = require('joi');
const { validateWithJoi } = require('./common');


const failureReasonSchema = Joi.object({
  failureCode:    Joi.string().max(64).optional(),
  failureMessage: Joi.string().max(255).optional(),
}).options({ stripUnknown: true });

const amountSchema = Joi.object({
  amount:   Joi.number().positive().optional(),
  currency: Joi.string().length(3).uppercase().optional(),
}).options({ stripUnknown: true });


/**
 * Valide le payload brut envoyé par PawaPay.
 * Couvre les deux cas : deposit (paiement entrant) et payout (reversement vendeur).
 *
 * - depositId  : présent pour les deposits
 * - payoutId   : présent pour les payouts
 * L'un des deux doit être fourni (xor géré au niveau service).
 *
 * stripUnknown: true — les champs inconnus de PawaPay sont silencieusement ignorés.
 */
const pawapayWebhookSchema = Joi.object({
  // Identifiant transaction — deposit OU payout
  depositId: Joi.string().max(128).optional(),
  payoutId:  Joi.string().max(128).optional(),

  status: Joi.string()
    .valid('ACCEPTED', 'COMPLETED', 'FAILED', 'DUPLICATE_IGNORED', 'ENQUEUED')
    .required(),

  failureReason:  failureReasonSchema.optional(),
  amount:         amountSchema.optional(),
  receivedAmount: amountSchema.optional(),
  currency:       Joi.string().length(3).uppercase().optional(),
  country:        Joi.string().max(2).optional(),
  correspondent:  Joi.string().max(64).optional(),
  statementDate:  Joi.string().isoDate().optional(),
  created:        Joi.string().isoDate().optional(),

  payer: Joi.object({
    type:    Joi.string().max(32).optional(),
    address: Joi.object({
      value: Joi.string().max(64).optional(),
    }).options({ stripUnknown: true }).optional(),
  }).options({ stripUnknown: true }).optional(),

  metadata: Joi.object().optional(),
})
  .or('depositId', 'payoutId')   // au moins l'un des deux obligatoire
  .options({ stripUnknown: true });


/**
 * @param {object} data - req.body (payload JSON déjà parsé)
 * @returns {{ error: Joi.ValidationError | undefined, value: object }}
 *
 * Note : la vérification de signature HMAC est faite séparément dans
 * webhook.service.js sur rawBody — ces deux validations sont complémentaires.
 */
const validatePawapayWebhook = (data) =>
  validateWithJoi(pawapayWebhookSchema, data);

module.exports = { validatePawapayWebhook };