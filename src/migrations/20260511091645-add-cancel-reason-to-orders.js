// migrations/XXXXXX-add-cancel-reason-to-orders.js

'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const table = await queryInterface.describeTable('orders');

    if (!table.cancelReason) {
      await queryInterface.addColumn('orders', 'cancelReason', {
        type: Sequelize.TEXT,
        allowNull: true,
        defaultValue: null,
        after: 'customerNotes', // optionnel, MySQL seulement
      });
    }
  },

  down: async (queryInterface) => {
    const table = await queryInterface.describeTable('orders');

    if (table.cancelReason) {
      await queryInterface.removeColumn('orders', 'cancelReason');
    }
  },
};
