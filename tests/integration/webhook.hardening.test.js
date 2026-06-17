'use strict';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

process.env.PAWAPAY_API_TOKEN = process.env.PAWAPAY_API_TOKEN || 'test_pawapay_token';
process.env.PAWAPAY_WEBHOOK_SECRET = process.env.PAWAPAY_WEBHOOK_SECRET || 'pawapay_test_secret';

const webhookRoutes = require('../../src/routes/webhook.routes');
const { emailQueue } = require('../../src/workers/queues/email.queue');
const redis = require('../../src/config/redis');
const db = require('../../src/models');

const buildTestApp = () => {
  const app = express();
  app.use('/api/webhooks/pawapay', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use('/api/webhooks', webhookRoutes);
  return app;
};

const request = (server, { method, path, body, headers = {} }) =>
  new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body ?? '';

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          'Content-Length': Buffer.byteLength(payload),
          ...headers,
        },
      },
      (res) => {
        let chunks = '';
        res.on('data', (chunk) => { chunks += chunk; });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            body: chunks,
          });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

after(async () => {
  if (emailQueue) {
    await emailQueue.close();
  }
  if (redis) {
    redis.disconnect();
  }
  if (db?.sequelize) {
    await db.sequelize.close();
  }
});

test('PawaPay webhook rejects missing signature when secret is configured', async () => {
  const app = buildTestApp();
  const server = app.listen(0);

  try {
    const payload = JSON.stringify({
      depositId: 'dep_123',
      status: 'COMPLETED'
    });
    const res = await request(server, {
      method: 'POST',
      path: '/api/webhooks/pawapay',
      body: payload,
      headers: { 'Content-Type': 'application/json' },
    });

    assert.equal(res.statusCode, 401);
  } finally {
    server.close();
  }
});
