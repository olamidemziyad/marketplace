'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  async up(queryInterface, Sequelize) {

    const tableDesc = await queryInterface.describeTable('products');

    if (!tableDesc.deletedAt) {
      await queryInterface.addColumn('products', 'deletedAt', {
        type:         Sequelize.DATE,
        allowNull:    true,
        defaultValue: null,
      });
    }

    await queryInterface.sequelize.query(`
      UPDATE products
      SET \`stock\` = 0
      WHERE \`stock\` IS NULL
    `);

    await queryInterface.changeColumn('products', 'stock', {
      type:         Sequelize.INTEGER,
      allowNull:    false,
      defaultValue: 0,
    });

    await queryInterface.sequelize.query(`
      UPDATE products
      SET \`isActive\` = true
      WHERE \`isActive\` IS NULL
    `);

    await queryInterface.changeColumn('products', 'isActive', {
      type:         Sequelize.BOOLEAN,
      allowNull:    false,
      defaultValue: true,
    });

    await queryInterface.addIndex('products', {
      fields: ['isActive'],
      name:   'products_isActive_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['sellerId'],
      name:   'products_sellerId_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['categoryId'],
      name:   'products_categoryId_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['price'],
      name:   'products_price_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['isActive', 'createdAt'],
      name:   'products_isActive_createdAt_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['sellerId', 'isActive'],
      name:   'products_sellerId_isActive_idx',
    }).catch(() => {});

    await queryInterface.addIndex('products', {
      fields: ['categoryId', 'isActive'],
      name:   'products_categoryId_isActive_idx',
    }).catch(() => {});

    await queryInterface.sequelize.query(`
      DELETE FROM products
      WHERE \`sellerId\` NOT IN (SELECT id FROM users)
    `);

    await queryInterface.addConstraint('products', {
      fields:     ['sellerId'],
      type:       'foreign key',
      name:       'products_sellerId_fkey',
      references: { table: 'users', field: 'id' },
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    }).catch(() => {});

    await queryInterface.sequelize.query(`
      DELETE FROM products
      WHERE \`categoryId\` NOT IN (SELECT id FROM categories)
    `);

    await queryInterface.addConstraint('products', {
      fields:     ['categoryId'],
      type:       'foreign key',
      name:       'products_categoryId_fkey',
      references: { table: 'categories', field: 'id' },
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    }).catch(() => {});
  },


  async down(queryInterface, Sequelize) {

    await queryInterface.removeConstraint('products', 'products_categoryId_fkey')
      .catch(() => {});

    await queryInterface.removeConstraint('products', 'products_sellerId_fkey')
      .catch(() => {});

    await queryInterface.removeIndex('products', 'products_categoryId_isActive_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_sellerId_isActive_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_isActive_createdAt_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_price_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_categoryId_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_sellerId_idx').catch(() => {});
    await queryInterface.removeIndex('products', 'products_isActive_idx').catch(() => {});

    await queryInterface.changeColumn('products', 'isActive', {
      type:         Sequelize.BOOLEAN,
      allowNull:    true,
      defaultValue: true,
    });

    await queryInterface.changeColumn('products', 'stock', {
      type:         Sequelize.INTEGER,
      allowNull:    true,
      defaultValue: 0,
    });

    await queryInterface.removeColumn('products', 'deletedAt').catch(() => {});
  },
};