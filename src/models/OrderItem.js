'use strict';

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const OrderItem = sequelize.define(
    "OrderItem",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },

      //  FK explicite avec references
      orderId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'orders',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },

      //   FK explicite avec references
      productId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'products',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },

      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 1, //   — Une commande ne peut pas avoir 0 unité
        },
      },

      price: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 0,
        },
        comment: 'Prix unitaire au moment de la commande (immuable)',
      },

      lineTotal: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0 },
        comment: 'price × quantity au moment de la commande',
      },

      productName: {
        type: DataTypes.STRING(255),
        allowNull: false,
        comment: 'Nom du produit au moment de la commande (snapshot)',
      },

      productSnapshot: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: 'Snapshot complet du produit au moment de la commande (image, slug, options…)',
      },
    },
    {
      tableName: "order_items",
      timestamps: true,
      paranoid: true,
      indexes: [
        { fields: ['orderId'] },
        { fields: ['productId'] },
        { fields: ['deletedAt'] },
      ],
      hooks: {
        beforeCreate: (item) => {
          const qty   = parseInt(item.quantity, 10) || 0;
          const price = parseInt(item.price,    10) || 0;
          item.lineTotal = qty * price;
        },
        beforeUpdate: (item) => {
          if (item.changed('quantity') || item.changed('price')) {
            const qty   = parseInt(item.quantity, 10) || 0;
            const price = parseInt(item.price,    10) || 0;
            item.lineTotal = qty * price;
          }
        },
      },
    }
  );

  OrderItem.associate = (models) => {
    OrderItem.belongsTo(models.Order, {
      foreignKey: 'orderId',
      as: 'order',
      onDelete: 'CASCADE',
    });

    OrderItem.belongsTo(models.Product, {
      foreignKey: 'productId',
      as: 'product',
      onDelete: 'CASCADE',
    });

    OrderItem.hasMany(models.Return, {
      foreignKey: 'orderItemId',
      as: 'returns',
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });
  };

  return OrderItem;
};