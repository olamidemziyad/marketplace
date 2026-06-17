'use strict';



const crypto                    = require('crypto');
const { requestContext }        = require('../utils/logger');

// Valide le format UUID v4 du header entrant
// Sans validation, un client peut injecter n'importe quelle string
// dans les logs via x-request-id (log injection)
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const requestId = (req, res, next) => {
  const incoming = req.headers['x-request-id'];

  req.requestId =
    typeof incoming === 'string' && UUID_REGEX.test(incoming.trim())
      ? incoming.trim()
      : crypto.randomUUID();

  res.setHeader('x-request-id', req.requestId);

  // Tous les logs émis dans next() (controllers, services, middlewares suivants)
  // contiendront automatiquement { context: { requestId } } sans aucune
  // modification dans les services.
  requestContext.run({ requestId: req.requestId }, next);
};

module.exports = requestId;