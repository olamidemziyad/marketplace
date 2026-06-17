
'use strict';

module.exports = (sequelize, DataTypes) => {
  const LedgerEntry = sequelize.define(
    'LedgerEntry',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM('payment_success', 'refund', 'payout_requested'),
        allowNull: false,
      },
      direction: {
        type: DataTypes.ENUM('debit', 'credit'),
        allowNull: false,
      },
      amount: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: 'XAF',
      },
      paymentId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      orderId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      reference: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'ledger_entries',
      timestamps: true,
      paranoid: true,
      indexes: [
        { fields: ['type'] },
        { fields: ['paymentId'] },
        { fields: ['orderId'] },
        { fields: ['userId'] },
      ],
    }
  );

  LedgerEntry.associate = (models) => {
    LedgerEntry.belongsTo(models.Payment, {
      as: 'payment',
      foreignKey: 'paymentId',
      onDelete: 'SET NULL',
    });

    LedgerEntry.belongsTo(models.Order, {
      as: 'order',
      foreignKey: 'orderId',
      onDelete: 'SET NULL',
    });

    LedgerEntry.belongsTo(models.User, {
      as: 'user',
      foreignKey: 'userId',
      onDelete: 'SET NULL',
    });
  };

  return LedgerEntry;
};
