'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.PAWAPAY_API_TOKEN = process.env.PAWAPAY_API_TOKEN || 'test_pawapay_token';

const {
  mapPawapayStatus,
  mapRefundStatus,
  getReadableFailureReason,
} = require('../../src/services/pawapay.service');

test('mapPawapayStatus maps known provider statuses', () => {
  assert.equal(mapPawapayStatus('COMPLETED'), 'success');
  assert.equal(mapPawapayStatus('FAILED'), 'failed');
  assert.equal(mapPawapayStatus('PROCESSING'), 'processing');
  assert.equal(mapPawapayStatus('UNKNOWN_STATUS'), 'pending');
});

test('getReadableFailureReason returns friendly message when known', () => {
  assert.equal(getReadableFailureReason('INSUFFICIENT_BALANCE'), 'Solde insuffisant');
  assert.equal(getReadableFailureReason('SOMETHING_NEW'), 'SOMETHING_NEW');
});

test('mapRefundStatus maps known provider statuses', () => {
  assert.equal(mapRefundStatus('COMPLETED'), 'success');
  assert.equal(mapRefundStatus('REJECTED'), 'failed');
  assert.equal(mapRefundStatus('ACCEPTED'), 'processing');
  assert.equal(mapRefundStatus('UNMAPPED_STATUS'), 'pending');
});
