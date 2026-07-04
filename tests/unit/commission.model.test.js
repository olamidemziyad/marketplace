const test = require('node:test');
const assert = require('node:assert/strict');
const { Sequelize, DataTypes } = require('sequelize');

const commissionModel = require('../../src/models/Commission');

test('Commission status defaults to settled to match the settlement flow', () => {
  const sequelize = new Sequelize('mysql://root:root@127.0.0.1:3306/test_db', {
    logging: false,
    dialect: 'mysql',
  });

  const Commission = commissionModel(sequelize, DataTypes);

  assert.equal(Commission.rawAttributes.status.defaultValue, 'settled');
});
