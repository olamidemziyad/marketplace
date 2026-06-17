'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    const hasTable = (name) => normalized.includes(name);

    if (!hasTable('payouts')) {
      await queryInterface.createTable('payouts', {
        id: {
          type: Sequelize.UUID,
          primaryKey: true,
          allowNull: false,
        },
        sellerId: {
          type: Sequelize.UUID,
          allowNull: false,
        },
        reference: {
          type: Sequelize.STRING(64),
          allowNull: false,
          unique: true,
        },
        amount: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        currency: {
          type: Sequelize.STRING(3),
          allowNull: false,
          defaultValue: 'XAF',
        },
        status: {
          type: Sequelize.ENUM('requested', 'processing', 'paid', 'failed'),
          allowNull: false,
          defaultValue: 'requested',
        },
        requestedAt: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.fn('NOW'),
        },
        paidAt: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        failureReason: {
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
    }

    if (!hasTable('payout_orders')) {
      await queryInterface.createTable('payout_orders', {
        id: {
          type: Sequelize.UUID,
          primaryKey: true,
          allowNull: false,
        },
        payoutId: {
          type: Sequelize.UUID,
          allowNull: false,
          references: {
            model: 'payouts',
            key: 'id',
          },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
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
        amount: {
          type: Sequelize.INTEGER,
          allowNull: false,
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
    }

    if (!hasTable('ledger_entries')) {
      await queryInterface.createTable('ledger_entries', {
        id: {
          type: Sequelize.UUID,
          primaryKey: true,
          allowNull: false,
        },
        type: {
          type: Sequelize.ENUM('payment_success', 'refund', 'payout_requested'),
          allowNull: false,
        },
        direction: {
          type: Sequelize.ENUM('debit', 'credit'),
          allowNull: false,
        },
        amount: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        currency: {
          type: Sequelize.STRING(3),
          allowNull: false,
          defaultValue: 'XAF',
        },
        paymentId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'payments',
            key: 'id',
          },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        orderId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'orders',
            key: 'id',
          },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        userId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'users',
            key: 'id',
          },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        reference: {
          type: Sequelize.STRING(100),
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
    }

    if (!hasTable('webhook_events')) {
      await queryInterface.createTable('webhook_events', {
        id: {
          type: Sequelize.UUID,
          primaryKey: true,
          allowNull: false,
        },
        provider: {
          type: Sequelize.STRING(32),
          allowNull: false,
        },
        source: {
          type: Sequelize.STRING(64),
          allowNull: false,
        },
        eventId: {
          type: Sequelize.STRING(128),
          allowNull: true,
        },
        eventKey: {
          type: Sequelize.STRING(255),
          allowNull: false,
          unique: true,
        },
        paymentId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'payments',
            key: 'id',
          },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        orderId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: {
            model: 'orders',
            key: 'id',
          },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
        },
        status: {
          type: Sequelize.ENUM('received', 'processed', 'failed', 'duplicate'),
          allowNull: false,
          defaultValue: 'received',
        },
        payload: {
          type: Sequelize.JSON,
          allowNull: true,
        },
        errorMessage: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        processedAt: {
          type: Sequelize.DATE,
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
    }
  },

  async down(queryInterface) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    const hasTable = (name) => normalized.includes(name);

    if (hasTable('webhook_events')) {
      await queryInterface.dropTable('webhook_events');
    }
    if (hasTable('ledger_entries')) {
      await queryInterface.dropTable('ledger_entries');
    }
    if (hasTable('payout_orders')) {
      await queryInterface.dropTable('payout_orders');
    }
    if (hasTable('payouts')) {
      await queryInterface.dropTable('payouts');
    }
  },
};
