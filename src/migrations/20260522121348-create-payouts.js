'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable(
      'payouts',
      {
        id: {
          type:         Sequelize.UUID,
          defaultValue: Sequelize.literal('(UUID())'),
          primaryKey:   true,
          allowNull:    false,
        },
        sellerId: {
          type:       Sequelize.UUID,
          allowNull:  false,
          references: { model: 'users', key: 'id' },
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
          comment:   'Montant en XAF (entier, pas de décimales)',
        },
        currency: {
          type:         Sequelize.STRING(3),
          allowNull:    false,
          defaultValue: 'XAF',
        },
        paymentMethod: {
          type:      Sequelize.STRING(32),
          allowNull: false,
          comment:   'Ex: pawapay',
        },
        phoneNumber: {
          type:      Sequelize.STRING(20),
          allowNull: false,
          comment:   'Numéro mobile money du vendeur au moment du payout',
        },
        correspondent: {
          type:      Sequelize.STRING(50),
          allowNull: false,
          comment:   'Ex: MTN_MOMO_CMR, ORANGE_CMR',
        },
        providerPayoutId: {
          type:      Sequelize.STRING(128),
          allowNull: true,
          comment:   'ID retourné par PawaPay après soumission',
        },
        status: {
          type:         Sequelize.ENUM('requested', 'processing', 'paid', 'failed'),
          allowNull:    false,
          defaultValue: 'requested',
        },
        requestedAt: {
          type:         Sequelize.DATE,
          allowNull:    false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        paidAt: {
          type:      Sequelize.DATE,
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

    await queryInterface.addIndex('payouts', ['sellerId'],  { name: 'idx_payouts_seller_id' });
    await queryInterface.addIndex('payouts', ['status'],    { name: 'idx_payouts_status' });
    await queryInterface.addIndex('payouts', ['reference'], { name: 'idx_payouts_reference', unique: true });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payouts', { ifExists: true });
  },
};