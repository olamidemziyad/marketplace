'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'returns',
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
        orderItemId: {
          type:       Sequelize.UUID,
          allowNull:  true,
          references: { model: 'order_items', key: 'id' },
          onDelete:   'SET NULL',
          onUpdate:   'CASCADE',
        },
        buyerId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'users', key: 'id' },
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
        status: {
          type:         Sequelize.ENUM('requested', 'approved', 'rejected', 'completed', 'cancelled'),
          allowNull:    false,
          defaultValue: 'requested',
        },
        reason: {
          type:      Sequelize.TEXT,
          allowNull: false,
        },
        resolution: {
          type:      Sequelize.TEXT,
          allowNull: true,
        },
        rejectionReason: {
          type:      Sequelize.TEXT,
          allowNull: true,
        },
        requestedAt: {
          type:         Sequelize.DATE,
          allowNull:    false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        reviewedAt: {
          type:      Sequelize.DATE,
          allowNull: true,
        },
        resolvedAt: {
          type:      Sequelize.DATE,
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

    await queryInterface.addIndex('returns', ['orderId'],     { name: 'idx_returns_order_id' });
    await queryInterface.addIndex('returns', ['orderItemId'], { name: 'idx_returns_order_item_id' });
    await queryInterface.addIndex('returns', ['buyerId'],     { name: 'idx_returns_buyer_id' });
    await queryInterface.addIndex('returns', ['sellerId'],    { name: 'idx_returns_seller_id' });
    await queryInterface.addIndex('returns', ['status'],      { name: 'idx_returns_status' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('returns', { ifExists: true });
  },
};