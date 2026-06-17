'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = 'addresses';

    const tableDescription = await queryInterface.describeTable(table);

    const addIfMissing = async (colName, colDef) => {
      if (!tableDescription[colName]) {
        await queryInterface.addColumn(table, colName, colDef);
      }
    };

    await addIfMissing('deliveryMethod', {
      type: Sequelize.ENUM('home_delivery', 'agency_pickup'),
      defaultValue: 'home_delivery',
      allowNull: false
    });

    await addIfMissing('landmark', {
      type: Sequelize.STRING(255),
      allowNull: true,
      comment: 'Repère visuel pour le livreur (ex: Face pharmacie X, Carrefour Y)'
    });

    // Note: Changing city to ENUM is done at model level (Sequelize sync). 
    // This migration only adds missing columns safely.
  },

  async down(queryInterface) {
    const table = 'addresses';

    await queryInterface.removeColumn(table, 'deliveryMethod').catch(() => {});
    await queryInterface.removeColumn(table, 'landmark').catch(() => {});
  }
};
