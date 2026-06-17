'use strict';

module.exports = (sequelize, DataTypes) => {
  const Return = sequelize.define(
    'Return',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },
      orderId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      orderItemId: {
        type:      DataTypes.UUID,
        allowNull: true,
      },
      buyerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      status: {
        type:         DataTypes.ENUM('requested', 'approved', 'rejected', 'completed', 'cancelled'),
        allowNull:    false,
        defaultValue: 'requested',
      },
      reason: {
        type:      DataTypes.TEXT,
        allowNull: false,
      },
      resolution: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },
      rejectionReason: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },
      requestedAt: {
        type:         DataTypes.DATE,
        allowNull:    false,
        defaultValue: DataTypes.NOW,
      },
      reviewedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
      resolvedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
      // deletedAtsupprimé, géré automatiquement par paranoid: true
    },
    {
      tableName:  'returns',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { fields: ['orderId'] },
        { fields: ['orderItemId'] },
        { fields: ['buyerId'] },
        { fields: ['sellerId'] },
        { fields: ['status'] },
      ],
    }
  );

  Return.associate = (models) => {
    Return.belongsTo(models.Order, {
      as:       'order',
      foreignKey: 'orderId',
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    Return.belongsTo(models.OrderItem, {
      as:         'orderItem',
      foreignKey: 'orderItemId',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });

    Return.belongsTo(models.User, {
      as:         'buyer',
      foreignKey: 'buyerId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });

    Return.belongsTo(models.User, {
      as:         'seller',
      foreignKey: 'sellerId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });
  };

  return Return;
};