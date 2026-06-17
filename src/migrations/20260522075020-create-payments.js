'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT COUNT(*) as count FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'payments'`,
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );
    if (tableExists[0].count > 0) return;

    await queryInterface.createTable('payments', {
      id: {
        type:         Sequelize.DataTypes.UUID,
        defaultValue: Sequelize.DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },

      orderId: {
        type:       Sequelize.DataTypes.UUID,
        allowNull:  true,
        references: { model: 'orders', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
        field:      'orderId',
      },

      userId: {
        type:       Sequelize.DataTypes.UUID,
        allowNull:  false,
        references: { model: 'users', key: 'id' },
        onDelete:   'RESTRICT',
        onUpdate:   'CASCADE',
        field:      'userId',
      },

      sessionId: {
        type:      Sequelize.DataTypes.UUID,
        allowNull: true,
        field:     'sessionId',
      },

      paymentMethod: {
        type:      Sequelize.DataTypes.ENUM('pawapay'),
        allowNull: false,
        field:     'paymentMethod',
      },

      amount: {
        type:      Sequelize.DataTypes.INTEGER,
        allowNull: false,
      },

      currency: {
        type:         Sequelize.DataTypes.STRING(3),
        allowNull:    false,
        defaultValue: 'XAF',
      },

      status: {
        type: Sequelize.DataTypes.ENUM(
          'pending', 'processing', 'success',
          'failed', 'cancelled', 'refunded'
        ),
        allowNull:    false,
        defaultValue: 'pending',
      },

      providerTransactionId: {
        type:      Sequelize.DataTypes.STRING(255),
        allowNull: true,
        unique:    true,
        field:     'providerTransactionId',
      },

      phoneNumber: {
        type:      Sequelize.DataTypes.STRING(30),
        allowNull: true,
        field:     'phoneNumber',
      },

      transactionFee: {
        type:         Sequelize.DataTypes.INTEGER,
        allowNull:    false,
        defaultValue: 0,
        field:        'transactionFee',
      },

      netAmount: {
        type:      Sequelize.DataTypes.INTEGER,
        allowNull: true,
        field:     'netAmount',
      },

      metadata: {
        type:      Sequelize.DataTypes.JSON,
        allowNull: true,
      },

      failureReason: {
        type:      Sequelize.DataTypes.TEXT,
        allowNull: true,
        field:     'failureReason',
      },

      verifiedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: true,
        field:     'verifiedAt',
      },

      processedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: true,
        field:     'processedAt',
      },

      webhookPayload: {
        type:      Sequelize.DataTypes.JSON,
        allowNull: true,
        field:     'webhookPayload',
      },

      ipAddress: {
        type:      Sequelize.DataTypes.STRING(45),
        allowNull: true,
        field:     'ipAddress',
      },

      userAgent: {
        type:      Sequelize.DataTypes.TEXT,
        allowNull: true,
        field:     'userAgent',
      },

      createdAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: false,
        field:     'createdAt',
      },

      updatedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: false,
        field:     'updatedAt',
      },

      deletedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: true,
        field:     'deletedAt',
      },
    });

    const addIndexIfNotExists = async (table, fields, options) => {
      const existing = await queryInterface.sequelize.query(
        `SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME   = '${table}'
           AND INDEX_NAME   = '${options.name}'`,
        { type: queryInterface.sequelize.QueryTypes.SELECT }
      );
      if (existing.length === 0) {
        await queryInterface.addIndex(table, fields, options);
      }
    };

    await addIndexIfNotExists('payments', ['userId'],                 { name: 'payments_user_id' });
    await addIndexIfNotExists('payments', ['orderId'],                { name: 'payments_order_id' });
    await addIndexIfNotExists('payments', ['sessionId'],              { name: 'payments_session_id' });
    await addIndexIfNotExists('payments', ['status'],                 { name: 'payments_status' });
    await addIndexIfNotExists('payments', ['createdAt'],              { name: 'payments_created_at' });
    await addIndexIfNotExists('payments', ['providerTransactionId'],  { name: 'payments_provider_transaction_id' });
    await addIndexIfNotExists('payments', ['deletedAt'],              { name: 'payments_deleted_at' });
  },

  async down(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT COUNT(*) as count FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'payments'`,
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );
    if (tableExists[0].count === 0) return;

    await queryInterface.dropTable('payments');
  },
};