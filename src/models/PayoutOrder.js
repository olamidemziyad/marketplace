'use strict';


module.exports = (sequelize, DataTypes) => {
  const PayoutOrder = sequelize.define(
    'PayoutOrder',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },
      payoutId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      orderId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      amount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        comment:   'Montant en XAF au moment du payout',
      },
    },
    {
      tableName:  'payout_orders',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { fields: ['payoutId'] },
        { unique: true, fields: ['orderId'] },
      ],
    }
  );

  PayoutOrder.associate = (models) => {
    PayoutOrder.belongsTo(models.Payout, {
      as:         'payout',
      foreignKey: 'payoutId',
      onDelete:   'CASCADE',
    });

    PayoutOrder.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'CASCADE',
    });
  };

  return PayoutOrder;
};