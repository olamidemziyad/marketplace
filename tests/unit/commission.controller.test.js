const test = require('node:test');
const assert = require('node:assert/strict');

const commissionController = require('../../src/controllers/commission.controller');
const commissionService = require('../../src/services/commission.service');
const apiResponse = require('../../src/utils/apiResponse');

test('getMyCommissions forwards service commissions array to paginated response', async () => {
  const originalListSellerCommissions = commissionService.listSellerCommissions;
  const originalPaginated = apiResponse.paginated;

  const fakeResult = {
    commissions: [{ id: 1, status: 'settled' }],
    pagination: { totalItems: 1, page: 1, limit: 20, totalPages: 1 },
  };

  const calls = [];
  commissionService.listSellerCommissions = async () => fakeResult;
  apiResponse.paginated = (res, items, pagination, message) => {
    calls.push({ res, items, pagination, message });
    return { ok: true };
  };

  try {
    await commissionController.getMyCommissions({ user: { id: 42 }, validatedQuery: {} }, {});

    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].items, fakeResult.commissions);
    assert.deepEqual(calls[0].pagination, fakeResult.pagination);
    assert.equal(calls[0].message, 'Commissions récupérées');
  } finally {
    commissionService.listSellerCommissions = originalListSellerCommissions;
    apiResponse.paginated = originalPaginated;
  }
});

test('getAllCommissions forwards service commissions array to paginated response', async () => {
  const originalListAllCommissions = commissionService.listAllCommissions;
  const originalPaginated = apiResponse.paginated;

  const fakeResult = {
    commissions: [{ id: 2, status: 'pending' }],
    pagination: { totalItems: 1, page: 1, limit: 20, totalPages: 1 },
  };

  const calls = [];
  commissionService.listAllCommissions = async () => fakeResult;
  apiResponse.paginated = (res, items, pagination, message) => {
    calls.push({ res, items, pagination, message });
    return { ok: true };
  };

  try {
    await commissionController.getAllCommissions({ validatedQuery: {} }, {});

    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].items, fakeResult.commissions);
    assert.deepEqual(calls[0].pagination, fakeResult.pagination);
    assert.equal(calls[0].message, 'Commissions récupérées');
  } finally {
    commissionService.listAllCommissions = originalListAllCommissions;
    apiResponse.paginated = originalPaginated;
  }
});
