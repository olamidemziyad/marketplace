'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('orders');
    const sequelize = queryInterface.sequelize;
    const dialect = sequelize.getDialect();

    if (dialect === 'postgres') {
      await sequelize.query("ALTER TYPE enum_orders_status ADD VALUE IF NOT EXISTS 'completed';");
      await sequelize.query("ALTER TYPE enum_orders_status ADD VALUE IF NOT EXISTS 'disputed';");
    } else {
      await queryInterface.changeColumn('orders', 'status', {
        type: Sequelize.ENUM(
          'pending',
          'paid',
          'confirmed',
          'processing',
          'shipped',
          'delivered',
          'completed',
          'disputed',
          'cancelled',
          'refunded'
        ),
        defaultValue: 'pending',
        allowNull: false,
      });
    }

    if (!table.completedAt) {
      await queryInterface.addColumn('orders', 'completedAt', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }

    if (!table.disputeReason) {
      await queryInterface.addColumn('orders', 'disputeReason', {
        type: Sequelize.TEXT,
        allowNull: true,
      });
    }

    if (!table.disputedAt) {
      await queryInterface.addColumn('orders', 'disputedAt', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('orders');

    if (table.completedAt) {
      await queryInterface.removeColumn('orders', 'completedAt');
    }
    if (table.disputeReason) {
      await queryInterface.removeColumn('orders', 'disputeReason');
    }
    if (table.disputedAt) {
      await queryInterface.removeColumn('orders', 'disputedAt');
    }

    await queryInterface.changeColumn('orders', 'status', {
      type: Sequelize.ENUM(
        'pending',
        'paid',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
        'refunded'
      ),
      defaultValue: 'pending',
      allowNull: false,
    });
  },
};
