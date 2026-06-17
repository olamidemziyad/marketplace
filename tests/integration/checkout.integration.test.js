'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

const { validateCheckout } = require('../../src/validators/order.validator');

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
          resolve({
            statusCode: res.statusCode,
            body: chunks ? JSON.parse(chunks) : null,
          });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

const buildApp = () => {
  const app = express();
  app.use(express.json());

  app.post('/checkout', validateCheckout, (req, res) => {
    res.status(201).json({
      success: true,
      phoneNumber: req.body.phoneNumber || null,
    });
  });

  return app;
};

test('checkout requires correspondent for pawapay', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const res = await request(server, {
      method: 'POST',
      path: '/checkout',
      body: JSON.stringify({
        addressId: '9e2e74f3-7de6-4d0f-a269-cf5eb4a9fc2b',
        paymentMethod: 'pawapay',
        phoneNumber: '677889900'
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.equal(res.statusCode, 400);
  } finally {
    server.close();
  }
});

test('checkout accepts valid PawaPay payload', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const res = await request(server, {
      method: 'POST',
      path: '/checkout',
      body: JSON.stringify({
        addressId: '9e2e74f3-7de6-4d0f-a269-cf5eb4a9fc2b',
        paymentMethod: 'pawapay',
        correspondent: 'MTN_MOMO_CMR',
        phoneNumber: '6 77 88 99 00',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
  } finally {
    server.close();
  }
});
