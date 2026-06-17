// migrations/XXXXXX-update-products-paranoid-indexes.js

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const table = await queryInterface.describeTable('products');
    const indexes = await queryInterface.showIndex('products');

    const addIndexIfMissing = async (fields, options) => {
      const indexExists = indexes.some((index) => index.name === options.name);

      if (!indexExists) {
        await queryInterface.addIndex('products', fields, options);
      }
    };

    if (!table.deletedAt) {
      await queryInterface.addColumn('products', 'deletedAt', {
        type: Sequelize.DATE,
        allowNull: true,
        defaultValue: null,
      });
    }

    await addIndexIfMissing(['sellerId'],   { name: 'products_seller_id' });
    await addIndexIfMissing(['categoryId'], { name: 'products_category_id' });
    await addIndexIfMissing(['isActive'],   { name: 'products_is_active' });
    await addIndexIfMissing(['price'],      { name: 'products_price' });
    await addIndexIfMissing(['createdAt'],  { name: 'products_created_at' });
    await addIndexIfMissing(['deletedAt'],  { name: 'products_deleted_at' });
  },

  down: async (queryInterface) => {
    const table = await queryInterface.describeTable('products');
    const indexes = await queryInterface.showIndex('products');

    const removeIndexIfExists = async (indexName) => {
      if (indexes.some((index) => index.name === indexName)) {
        await queryInterface.removeIndex('products', indexName);
      }
    };

    await removeIndexIfExists('products_seller_id');
    await removeIndexIfExists('products_category_id');
    await removeIndexIfExists('products_is_active');
    await removeIndexIfExists('products_price');
    await removeIndexIfExists('products_created_at');
    await removeIndexIfExists('products_deleted_at');

    if (table.deletedAt) {
      await queryInterface.removeColumn('products', 'deletedAt');
    }
  },
};
