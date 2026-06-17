'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableName = 'order_items';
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

        orderId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
          field: 'orderId',
        },

        productId: {
          type: Sequelize.DataTypes.UUID,
          allowNull: false,
          references: { model: 'products', key: 'id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
          field: 'productId',
        },

        quantity: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
        },

        price: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
        },

        lineTotal: {
          type: Sequelize.DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
          field: 'lineTotal',
        },

        productName: {
          type: Sequelize.DataTypes.STRING(255),
          allowNull: false,
          field: 'productName',
        },

        productSnapshot: {
          type: Sequelize.DataTypes.JSON,
          allowNull: true,
          field: 'productSnapshot',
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

    await addIndexIfMissing(['orderId'], { name: 'order_items_order_id' });
    await addIndexIfMissing(['productId'], { name: 'order_items_product_id' });
    await addIndexIfMissing(['deletedAt'], { name: 'order_items_deleted_at' });
  },

  async down(queryInterface) {
    const tableName = 'order_items';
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
