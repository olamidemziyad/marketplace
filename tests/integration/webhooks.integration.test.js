'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

process.env.PAWAPAY_API_TOKEN = process.env.PAWAPAY_API_TOKEN || 'test_pawapay_token';
process.env.PAWAPAY_WEBHOOK_SECRET = process.env.PAWAPAY_WEBHOOK_SECRET || 'pawapay_test_secret';

const webhookRoutes = require('../../src/routes/webhook.routes');

const request = (server, { method, path, body, headers = {} }) =>
  new Promise((resolve, reject) => {
    const payload = body ?? '';
    const address = server.address();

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
          let body = null;
          try {
            body = chunks ? JSON.parse(chunks) : null;
          } catch (_) {
            body = { raw: chunks };
          }
          resolve({ statusCode: res.statusCode, body });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

const buildApp = () => {
  const app = express();
  app.use('/api/webhooks/pawapay', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use('/api/webhooks', webhookRoutes);
  return app;
};

test('webhooks route returns 404 for unsupported endpoints', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const res = await request(server, {
      method: 'GET',
      path: '/api/webhooks/test',
    });

    assert.equal(res.statusCode, 404);
  } finally {
    server.close();
  }
});

test('pawapay webhook rejects missing signature', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const payload = JSON.stringify({ depositId: 'dep_1', status: 'COMPLETED' });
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
