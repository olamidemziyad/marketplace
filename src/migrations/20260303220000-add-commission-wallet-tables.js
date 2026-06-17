'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    const hasTable = (name) => normalized.includes(name);

    if (!hasTable('wallets')) {
      await queryInterface.createTable('wallets', {
        id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
        sellerId: {
          type: Sequelize.UUID,
          allowNull: false,
          unique: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        balance: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: 'XAF' },
        status: {
          type: Sequelize.ENUM('active', 'frozen'),
          allowNull: false,
          defaultValue: 'active',
        },
        metadata: { type: Sequelize.JSON, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      });
    }

    if (!hasTable('commissions')) {
      await queryInterface.createTable('commissions', {
        id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
        orderId: {
          type: Sequelize.UUID,
          allowNull: false,
          unique: true,
          references: { model: 'orders', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        sellerId: {
          type: Sequelize.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        paymentId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'payments', key: 'id' },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        grossAmount: { type: Sequelize.INTEGER, allowNull: false },
        platformFee: { type: Sequelize.INTEGER, allowNull: false },
        netSellerAmount: { type: Sequelize.INTEGER, allowNull: false },
        currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: 'XAF' },
        status: {
          type: Sequelize.ENUM('accrued', 'settled', 'reversed'),
          allowNull: false,
          defaultValue: 'accrued',
        },
        settledAt: { type: Sequelize.DATE, allowNull: true },
        metadata: { type: Sequelize.JSON, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      });
    }

    if (!hasTable('wallet_transactions')) {
      await queryInterface.createTable('wallet_transactions', {
        id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
        walletId: {
          type: Sequelize.UUID,
          allowNull: false,
          references: { model: 'wallets', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        sellerId: {
          type: Sequelize.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        type: { type: Sequelize.ENUM('credit', 'debit'), allowNull: false },
        category: {
          type: Sequelize.ENUM('sale', 'payout', 'refund_adjustment', 'manual'),
          allowNull: false,
        },
        amount: { type: Sequelize.INTEGER, allowNull: false },
        balanceBefore: { type: Sequelize.INTEGER, allowNull: false },
        balanceAfter: { type: Sequelize.INTEGER, allowNull: false },
        reference: { type: Sequelize.STRING(120), allowNull: false, unique: true },
        orderId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'orders', key: 'id' },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        payoutId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'payouts', key: 'id' },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        metadata: { type: Sequelize.JSON, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      });
    }
  },

  async down(queryInterface) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (normalized.includes('wallet_transactions')) {
      await queryInterface.dropTable('wallet_transactions');
    }
    if (normalized.includes('commissions')) {
      await queryInterface.dropTable('commissions');
    }
    if (normalized.includes('wallets')) {
      await queryInterface.dropTable('wallets');
    }
  },
};
