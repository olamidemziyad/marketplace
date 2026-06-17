'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.tableExists('webhook_events');
    if (tableExists) return;

    await queryInterface.createTable('webhook_events', {
      id: {
        type:         Sequelize.UUID,
        defaultValue: Sequelize.literal('(UUID())'),
        primaryKey:   true,
        allowNull:    false,
      },

      provider: {
        type:      Sequelize.STRING(32),
        allowNull: false,
      },

      source: {
        type:      Sequelize.STRING(64),
        allowNull: false,
      },

      eventId: {
        type:      Sequelize.STRING(128),
        allowNull: true,
      },

      eventKey: {
        type:      Sequelize.STRING(255),
        allowNull: false,
        unique:    true,
      },

      paymentId: {
        type:       Sequelize.UUID,
        allowNull:  true,
        references: { model: 'payments', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
      },

      orderId: {
        type:       Sequelize.UUID,
        allowNull:  true,
        references: { model: 'orders', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
      },

      status: {
        type:         Sequelize.ENUM('received', 'processed', 'failed', 'duplicate'),
        allowNull:    false,
        defaultValue: 'received',
      },

      payload: {
        type:      Sequelize.JSON,
        allowNull: true,
      },

      errorMessage: {
        type:      Sequelize.TEXT,
        allowNull: true,
      },

      processedAt: {
        type:      Sequelize.DATE,
        allowNull: true,
      },

      // timestamps (paranoid: true)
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
    }, {
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    });

    await queryInterface.addIndex('webhook_events', ['eventKey'], {
      unique: true,
      name:   'webhook_events_eventKey_unique',
    });

    await queryInterface.addIndex('webhook_events', ['provider'], {
      name: 'webhook_events_provider',
    });

    await queryInterface.addIndex('webhook_events', ['status'], {
      name: 'webhook_events_status',
    });

    await queryInterface.addIndex('webhook_events', ['paymentId'], {
      name: 'webhook_events_paymentId',
    });

    await queryInterface.addIndex('webhook_events', ['orderId'], {
      name: 'webhook_events_orderId',
    });

    await queryInterface.addIndex('webhook_events', ['deletedAt'], {
      name: 'webhook_events_deletedAt',
    });
  },

  async down(queryInterface, Sequelize) {
    const tableExists = await queryInterface.tableExists('webhook_events');
    if (!tableExists) return;

    await queryInterface.dropTable('webhook_events');

    // Supprimer l'ENUM manuellement sous MySQL (non géré automatiquement par dropTable)
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS `enum_webhook_events_status`;'
    );
  },
};