'use strict';

// - completed → [] côté vendeur (plus de refunded direct)
// - disputed → ['cancelled'] côté vendeur (résolution = admin only)

const test   = require('node:test');
const assert = require('node:assert/strict');
const {
  canTransitionOrderStatus,
  canAdminTransitionOrderStatus,
  isTerminalStatus,
  getAllowedNextStatuses,
} = require('../../src/utils/orderStatus');


test('Vendor: allows valid transitions', () => {
  assert.equal(canTransitionOrderStatus('pending',    'paid'),        true);
  assert.equal(canTransitionOrderStatus('pending',    'confirmed'),   true);
  assert.equal(canTransitionOrderStatus('pending',    'cancelled'),   true);
  assert.equal(canTransitionOrderStatus('paid',       'processing'),  true);
  assert.equal(canTransitionOrderStatus('paid',       'cancelled'),   true);
  assert.equal(canTransitionOrderStatus('processing', 'shipped'),     true);
  assert.equal(canTransitionOrderStatus('shipped',    'delivered'),   true);
  assert.equal(canTransitionOrderStatus('delivered',  'completed'),   true);
  assert.equal(canTransitionOrderStatus('delivered',  'disputed'),    true);
  assert.equal(canTransitionOrderStatus('disputed',   'cancelled'),   true);
});


test('Vendor: rejects invalid transitions', () => {
  assert.equal(canTransitionOrderStatus('pending',   'delivered'),  false);
  assert.equal(canTransitionOrderStatus('delivered', 'processing'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'paid'),       false);
  assert.equal(canTransitionOrderStatus('refunded',  'pending'),    false);

  assert.equal(canTransitionOrderStatus('paid',      'refunded'),   false); // était true avant
  assert.equal(canTransitionOrderStatus('completed', 'refunded'),   false); // était true avant
  assert.equal(canTransitionOrderStatus('disputed',  'refunded'),   false); // était true avant
});


test('Admin: can trigger refund from paid, completed, disputed', () => {
  assert.equal(canAdminTransitionOrderStatus('paid',      'refunded'),  true);
  assert.equal(canAdminTransitionOrderStatus('completed', 'refunded'),  true);
  assert.equal(canAdminTransitionOrderStatus('disputed',  'refunded'),  true);
  assert.equal(canAdminTransitionOrderStatus('cancelled', 'refunded'),  true);
});

test('Admin: rejects truly invalid transitions', () => {
  assert.equal(canAdminTransitionOrderStatus('refunded', 'pending'),   false);
  assert.equal(canAdminTransitionOrderStatus('refunded', 'paid'),      false);
  assert.equal(canAdminTransitionOrderStatus('cancelled', 'shipped'),  false);
});


test('Terminal statuses are correctly identified', () => {
  assert.equal(isTerminalStatus('cancelled'), true);
  assert.equal(isTerminalStatus('refunded'),  true);
  assert.equal(isTerminalStatus('pending'),   false);
  assert.equal(isTerminalStatus('shipped'),   false);
});


test('getAllowedNextStatuses returns correct list for vendor', () => {
  const next = getAllowedNextStatuses('paid', false);
  assert.ok(next.includes('processing'));
  assert.ok(next.includes('cancelled'));
  assert.ok(!next.includes('refunded'));
});

test('getAllowedNextStatuses returns extended list for admin', () => {
  const next = getAllowedNextStatuses('paid', true);
  assert.ok(next.includes('refunded'));  // admin peut rembourser
  assert.ok(next.includes('processing'));
});