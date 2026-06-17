'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableName = 'orders';
    const tables = await queryInterface.showAllTables();
    const tableExists = tables.some((table) => {
      const name = typeof table === 'string' ? table : table.tableName;

      return name === tableName;
    });

    if (!tableExists) {
      await queryInterface.createTable(tableName, {
        id: {
          type: Sequelize.DataTypes.UUID,
          defaultValue: Sequelize.DataTypes.UUIDV4,
          primaryKey: true,
          allowNull: false,
        },

        orderNumber: {
          type: Sequelize.DataTypes.STRING(50),
          allowNull: true,
          field: 'orderNumber',
        },

        sessionId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: true,
          field: 'sessionId',
        },

        buyerId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
          field: 'buyerId',
        },

        sellerId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
          field: 'sellerId',
        },

        addressId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: true,
          references: { model: 'addresses', key: 'id' },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
          field: 'addressId',
        },

        status: {
          type: Sequelize.DataTypes.ENUM(
            'pending',
            'paid',
            'confirmed',
            'processing',
            'shipped',
            'delivered',
            'completed',
            'disputed',
            'cancelled',
            'refunded',
          ),
          allowNull: false,
          defaultValue: 'pending',
        },

        paymentIntentId: {
          type: Sequelize.DataTypes.STRING,
          allowNull: true,
          field: 'paymentIntentId',
        },

        paymentId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: true,
          references: { model: 'payments', key: 'id' },
          onDelete: 'SET NULL',
          onUpdate: 'CASCADE',
          field: 'paymentId',
        },

        subtotal: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
        },

        shippingFee: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: 'shippingFee',
        },

        platformFee: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: 'platformFee',
        },

        totalAmount: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
          field: 'totalAmount',
        },

        sellerAmount: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: 'sellerAmount',
        },

        customerNotes: {
          type: Sequelize.DataTypes.TEXT,
          allowNull: true,
          field: 'customerNotes',
        },

        trackingNumber: {
          type: Sequelize.DataTypes.STRING(100),
          allowNull: true,
          field: 'trackingNumber',
        },

        cancelReason: {
          type: Sequelize.DataTypes.TEXT,
          allowNull: true,
          field: 'cancelReason',
        },

        cancelledAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: true,
          field: 'cancelledAt',
        },

        deliveredAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: true,
          field: 'deliveredAt',
        },

        completedAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: true,
          field: 'completedAt',
        },

        disputeReason: {
          type: Sequelize.DataTypes.TEXT,
          allowNull: true,
          field: 'disputeReason',
        },

        disputedAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: true,
          field: 'disputedAt',
        },

        createdAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: false,
          field: 'createdAt',
        },

        updatedAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: false,
          field: 'updatedAt',
        },

        deletedAt: {
          type: Sequelize.DataTypes.DATE,
          allowNull: true,
          field: 'deletedAt',
        },
      });
    }

    const indexes = await queryInterface.showIndex(tableName);
    const addIndexIfMissing = async (fields, options) => {
      const indexExists = indexes.some((index) => index.name === options.name);

      if (!indexExists) {
        await queryInterface.addIndex(tableName, fields, options);
      }
    };

    await addIndexIfMissing(['orderNumber'], { name: 'orders_order_number', unique: true });
    await addIndexIfMissing(['sessionId'], { name: 'orders_session_id' });
    await addIndexIfMissing(['buyerId'], { name: 'orders_buyer_id' });
    await addIndexIfMissing(['sellerId'], { name: 'orders_seller_id' });
    await addIndexIfMissing(['addressId'], { name: 'orders_address_id' });
    await addIndexIfMissing(['paymentId'], { name: 'orders_payment_id' });
    await addIndexIfMissing(['status'], { name: 'orders_status' });
    await addIndexIfMissing(['createdAt'], { name: 'orders_created_at' });
    await addIndexIfMissing(['deletedAt'], { name: 'orders_deleted_at' });
  },

  async down(queryInterface) {
    const tableName = 'orders';
    const tables = await queryInterface.showAllTables();
    const tableExists = tables.some((table) => {
      const name = typeof table === 'string' ? table : table.tableName;

      return name === tableName;
    });

    if (tableExists) {
      await queryInterface.dropTable(tableName);
    }
  },
};
