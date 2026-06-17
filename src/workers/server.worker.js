'use strict';


require('dotenv').config();

// Exporte workersReady (Promise) et closeWorkers pour le graceful shutdown.
// require('./index') initialise tous les workers (email, payment, order, notification).
const { workersReady, closeWorkers } = require('./index');

module.exports = { workersReady, closeWorkers };