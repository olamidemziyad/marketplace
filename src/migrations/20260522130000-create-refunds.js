'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'refunds',
      {
        id: {
          type:         Sequelize.UUID,
          defaultValue: Sequelize.literal('(UUID())'),
          primaryKey:   true,
          allowNull:    false,
        },
        paymentId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'payments', key: 'id' },
          onDelete:   'RESTRICT',
          onUpdate:   'CASCADE',
        },
        orderId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'orders', key: 'id' },
          onDelete:   'RESTRICT',
          onUpdate:   'CASCADE',
        },
        reference: {
          type:      Sequelize.STRING(64),
          allowNull: false,
          unique:    true,
        },
        amount: {
          type:      Sequelize.INTEGER,
          allowNull: false,
        },
        currency: {
          type:         Sequelize.STRING(3),
          allowNull:    false,
          defaultValue: 'XAF',
        },
        status: {
          type:         Sequelize.ENUM('requested', 'processing', 'refunded', 'failed'),
          allowNull:    false,
          defaultValue: 'requested',
        },
        reason: {
          type:      Sequelize.TEXT,
          allowNull: true,
        },
        providerRefundId: {
          type:      Sequelize.STRING(128),
          allowNull: true,
        },
        providerStatus: {
          type:      Sequelize.STRING(64),
          allowNull: true,
        },
        failureReason: {
          type:      Sequelize.TEXT,
          allowNull: true,
        },
        metadata: {
          type:      Sequelize.JSON,
          allowNull: true,
        },
        requestedAt: {
          type:         Sequelize.DATE,
          allowNull:    false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        refundedAt: {
          type:      Sequelize.DATE,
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

    await queryInterface.addIndex('refunds', ['paymentId'], { name: 'idx_refunds_payment_id' });
    await queryInterface.addIndex('refunds', ['orderId'], { name: 'idx_refunds_order_id' });
    await queryInterface.addIndex('refunds', ['status'], { name: 'idx_refunds_status' });
    await queryInterface.addIndex('refunds', ['reference'], {
      name: 'idx_refunds_reference',
      unique: true,
    });
    await queryInterface.addIndex('refunds', ['providerRefundId'], {
      name: 'idx_refunds_provider_refund_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('refunds', { ifExists: true });
  },
};
