'use strict';


const logger                   = require('../utils/logger');
const { workersReady }         = require('./index');

// Point d'entrée qui démarre TOUS les workers (email, payment, order, notification).
// workersReady est une Promise — on attend la résolution pour logger les workers actifs.

workersReady.then((workers) => {
  const activeWorkers = Object.keys(workers).filter((k) => workers[k] !== null);
  logger.info('workers.all.started', { activeWorkers });
}).catch((err) => {
  logger.error('workers.init.failed', { error: err.message });
});

module.exports = { workersReady };