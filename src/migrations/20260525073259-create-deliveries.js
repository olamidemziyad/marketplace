'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'deliveries',
      {
        id: {
          type:         Sequelize.UUID,
          defaultValue: Sequelize.literal('(UUID())'),
          primaryKey:   true,
          allowNull:    false,
        },
        orderId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'orders', key: 'id' },
          onDelete:   'RESTRICT',
          onUpdate:   'CASCADE',
        },
        sellerId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'users', key: 'id' },
          onDelete:   'RESTRICT',
          onUpdate:   'CASCADE',
        },
        buyerId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'users', key: 'id' },
          onDelete:   'RESTRICT',
          onUpdate:   'CASCADE',
        },
        carrier: {
          type:      Sequelize.STRING(120),
          allowNull: true,
        },
        trackingNumber: {
          type:      Sequelize.STRING(120),
          allowNull: true,
        },
        status: {
          type: Sequelize.ENUM(
            'pending', 'assigned', 'in_transit',
            'delivered', 'failed', 'returned', 'cancelled'
          ),
          allowNull:    false,
          defaultValue: 'pending',
        },
        estimatedDeliveryAt: {
          type:      Sequelize.DATE,
          allowNull: true,
        },
        deliveredAt: {
          type:      Sequelize.DATE,
          allowNull: true,
        },
        slaHours: {
          type:      Sequelize.INTEGER,
          allowNull: true,
        },
        isDelayed: {
          type:         Sequelize.BOOLEAN,
          allowNull:    false,
          defaultValue: false,
        },
        currentLocation: {
          type:      Sequelize.STRING(255),
          allowNull: true,
        },
        notes: {
          type:      Sequelize.TEXT,
          allowNull: true,
        },
        metadata: {
          type:      Sequelize.JSON,
          allowNull: true,
        },
        createdAt: {
          type:      Sequelize.DATE,
          allowNull: false,
        },
        updatedAt: {
          type:      Sequelize.DATE,
          allowNull: false,
        },
        deletedAt: {
          type:      Sequelize.DATE,
          allowNull: true,
        },
      },
      {
        ifNotExists: true,
        charset:     'utf8mb4',
        collate:     'utf8mb4_unicode_ci',
      }
    );

    await queryInterface.addIndex('deliveries', ['orderId'],  { name: 'idx_deliveries_order_id', unique: true });
    await queryInterface.addIndex('deliveries', ['sellerId'], { name: 'idx_deliveries_seller_id' });
    await queryInterface.addIndex('deliveries', ['buyerId'],  { name: 'idx_deliveries_buyer_id' });
    await queryInterface.addIndex('deliveries', ['status'],   { name: 'idx_deliveries_status' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('deliveries', { ifExists: true });
  },
};