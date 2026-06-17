// migrations/XXXXXX-add-expires-at-index-to-carts.js

'use strict';

module.exports = {
  up: async (queryInterface) => {
    const indexes = await queryInterface.showIndex('carts');

    if (!indexes.some((index) => index.name === 'carts_expires_at')) {
      await queryInterface.addIndex('carts', ['expiresAt'], {
        name: 'carts_expires_at',
      });
    }
  },

  down: async (queryInterface) => {
    const indexes = await queryInterface.showIndex('carts');

    if (indexes.some((index) => index.name === 'carts_expires_at')) {
      await queryInterface.removeIndex('carts', 'carts_expires_at');
    }
  },
};
