'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (normalized.includes('deliveries')) return;

    await queryInterface.createTable('deliveries', {
      id: {
        type: Sequelize.UUID,
        allowNull: false,
        primaryKey: true,
      },
      orderId: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'orders',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      sellerId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      buyerId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      carrier: {
        type: Sequelize.STRING(120),
        allowNull: true,
      },
      trackingNumber: {
        type: Sequelize.STRING(120),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM(
          'pending',
          'assigned',
          'in_transit',
          'delivered',
          'failed',
          'returned',
          'cancelled'
        ),
        allowNull: false,
        defaultValue: 'pending',
      },
      estimatedDeliveryAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      deliveredAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      slaHours: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      isDelayed: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      currentLocation: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
    });
  },

  async down(queryInterface) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (normalized.includes('deliveries')) {
      await queryInterface.dropTable('deliveries');
    }
  },
};
