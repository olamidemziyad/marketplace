'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'payout_orders',
      {
        id: {
          type:         Sequelize.UUID,
          defaultValue: Sequelize.literal('(UUID())'),
          primaryKey:   true,
          allowNull:    false,
        },
        payoutId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'payouts', key: 'id' },
          onDelete:   'CASCADE',
          onUpdate:   'CASCADE',
        },
        orderId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'orders', key: 'id' },
          onDelete:   'CASCADE',
          onUpdate:   'CASCADE',
        },
        amount: {
          type:      Sequelize.INTEGER,
          allowNull: false,
          comment:   'Montant en XAF au moment du payout',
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

    await queryInterface.addIndex('payout_orders', ['payoutId'], { name: 'idx_payout_orders_payout_id' });
    await queryInterface.addIndex('payout_orders', ['orderId'],  { name: 'idx_payout_orders_order_id', unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payout_orders', { ifExists: true });
  },
};