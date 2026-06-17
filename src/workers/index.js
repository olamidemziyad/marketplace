'use strict';


const { Worker }    = require('bullmq');
const {
  isRedisReady,
  buildWorkerOptions,
} = require('../config/bullmq');
const logger = require('../utils/logger');

const emailQueue        = require('./queues/email.queue');
const paymentQueue      = require('./queues/payment.queue');
const orderQueue        = require('./queues/order.queue');
const notificationQueue = require('./queues/notification.queue');

const { emailProcessor }        = require('./processors/email.processor');
const { paymentProcessor }      = require('./processors/payment.processor');
const { orderProcessor }        = require('./processors/order.processor');
const { notificationProcessor } = require('./processors/notification.processor');


const attachWorkerEvents = (worker, label) => {
  worker.on('completed', (job) => {
    logger.info('worker.job.completed', {
      worker:  label,
      jobName: job.name,
      jobId:   job.id,
    });
  });

  worker.on('failed', (job, err) => {
    logger.error('worker.job.failed', {
      worker:  label,
      jobName: job?.name,
      jobId:   job?.id,
      error:   err.message,
    });
  });

  worker.on('error', (error) => {
    logger.error('worker.error', { worker: label, error: error.message });
  });
};


const createWorker = (queueName, processor, label, options = {}) => {
  if (!queueName) {
    logger.warn('worker.skipped.no_queue_name', { worker: label });
    return null;
  }

  const worker = new Worker(queueName, processor, buildWorkerOptions(options));
  attachWorkerEvents(worker, label);
  logger.info('worker.initialized', { worker: label, queue: queueName });
  return worker;
};

// hasRedisConnection était figé à false au démarrage car ioredis était encore
// en 'connecting' — les workers n'étaient jamais créés.
// Si Redis n'est pas encore prêt au moment du require() de ce module,
// on retente avec un backoff exponentiel jusqu'à INIT_MAX_RETRIES fois.

const INIT_MAX_RETRIES = 5;
const INIT_RETRY_DELAY = 1000; // ms, doublé à chaque retry

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const initializeWorkers = async () => {
  let delay = INIT_RETRY_DELAY;

  for (let attempt = 1; attempt <= INIT_MAX_RETRIES; attempt++) {
    if (isRedisReady()) {
      const workers = {
        emailWorker:        createWorker(emailQueue.QUEUE_NAME,        emailProcessor,        'email',        { concurrency: 5 }),
        paymentWorker:      createWorker(paymentQueue.QUEUE_NAME,      paymentProcessor,      'payment'),
        orderWorker:        createWorker(orderQueue.QUEUE_NAME,        orderProcessor,        'order'),
        notificationWorker: createWorker(notificationQueue.QUEUE_NAME, notificationProcessor, 'notification'),
      };

      logger.info('workers.all.initialized', {
        active: Object.keys(workers).filter((k) => workers[k] !== null),
      });

      return workers;
    }

    if (attempt < INIT_MAX_RETRIES) {
      logger.warn('workers.redis.not_ready.retrying', { attempt, retryInMs: delay });
      await wait(delay);
      delay *= 2; // backoff exponentiel
    }
  }

  // Redis toujours indisponible après tous les retries → workers désactivés
  logger.warn('workers.disabled.redis_unavailable', {
    reason: `Redis non prêt après ${INIT_MAX_RETRIES} tentatives`,
  });

  return {
    emailWorker:        null,
    paymentWorker:      null,
    orderWorker:        null,
    notificationWorker: null,
  };
};

// Exporté pour être appelé depuis server.js lors du SIGTERM/SIGINT.
// Ferme proprement tous les workers actifs (vide les jobs en cours).

const closeWorkers = async (workers) => {
  const active = Object.entries(workers).filter(([, w]) => w !== null);
  if (active.length === 0) return;

  logger.info('workers.shutdown.initiated', { count: active.length });

  await Promise.allSettled(
    active.map(async ([name, worker]) => {
      try {
        await worker.close();
        logger.info('workers.shutdown.worker_closed', { worker: name });
      } catch (err) {
        logger.error('workers.shutdown.worker_close_failed', { worker: name, error: err.message });
      }
    })
  );

  logger.info('workers.shutdown.complete');
};

// Les workers sont initialisés de façon async.
// Les appelants qui ont besoin des instances (server.js shutdown) doivent
// attendre la promesse workersReady.

const workersReady = initializeWorkers();

module.exports = {
  workersReady,  // Promise<{ emailWorker, paymentWorker, orderWorker, notificationWorker }>
  closeWorkers,  // (workers) => Promise<void> — pour server.js graceful shutdown
};