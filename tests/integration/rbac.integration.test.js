'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

const authorize = require('../../src/middlewares/authorize');

const request = (server, { method, path, headers = {} }) =>
  new Promise((resolve, reject) => {
    const address = server.address();

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers,
      },
      (res) => {
        let chunks = '';
        res.on('data', (chunk) => {
          chunks += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            body: chunks ? JSON.parse(chunks) : null,
          });
        });
      }
    );

    req.on('error', reject);
    req.end();
  });

const buildApp = () => {
  const app = express();

  app.use((req, _res, next) => {
    req.user = { id: 'u1', role: req.headers['x-role'] };
    next();
  });

  app.get('/admin', authorize('admin'), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get('/seller', authorize('seller'), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  return app;
};

test('RBAC denies seller on admin route', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const res = await request(server, {
      method: 'GET',
      path: '/admin',
      headers: { 'x-role': 'seller' },
    });

    assert.equal(res.statusCode, 403);
  } finally {
    server.close();
  }
});

test('RBAC allows seller on seller route', async () => {
  const app = buildApp();
  const server = app.listen(0);

  try {
    const res = await request(server, {
      method: 'GET',
      path: '/seller',
      headers: { 'x-role': 'seller' },
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
  } finally {
    server.close();
  }
});
