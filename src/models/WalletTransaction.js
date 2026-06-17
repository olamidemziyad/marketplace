'use strict';


const { WALLET_TRANSACTION_TYPE } = require('../utils/constants');

module.exports = (sequelize, DataTypes) => {
  const WalletTransaction = sequelize.define(
    'WalletTransaction',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },
      walletId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      // Avant : strings inline ('credit', 'debit')
      // Maintenant : Object.values() → source unique de vérité
      type: {
        type:      DataTypes.ENUM(...Object.values(WALLET_TRANSACTION_TYPE)),
        allowNull: false,
      },
      // Avant : strings inline ('sale', 'payout', 'refund_adjustment', 'manual')
      // WALLET_TRANSACTION_TYPE couvre : credit, debit, commission, payout, refund
      category: {
        type:      DataTypes.ENUM(...Object.values(WALLET_TRANSACTION_TYPE)),
        allowNull: false,
      },
      amount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate: {
          isInt: true,
          min:   1,
        },
      },
      balanceBefore: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { isInt: true },
      },
      balanceAfter: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { isInt: true },
      },
      reference: {
        type:      DataTypes.STRING(120),
        allowNull: false,
      },
      orderId: {
        type:      DataTypes.UUID,
        allowNull: true,
      },
      payoutId: {
        type:      DataTypes.UUID,
        allowNull: true,
      },
      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName:  'wallet_transactions',
      timestamps: true,
      paranoid:   true,   // soft delete
      updatedAt:  false,  // transaction financière immuable
      indexes: [
        { fields: ['walletId'] },
        { fields: ['sellerId'] },
        { unique: true, fields: ['reference'] },
      ],
    }
  );

  WalletTransaction.associate = (models) => {
    WalletTransaction.belongsTo(models.Wallet, {
      as:         'wallet',
      foreignKey: 'walletId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
    WalletTransaction.belongsTo(models.User, {
      as:         'seller',
      foreignKey: 'sellerId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
    WalletTransaction.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });
    WalletTransaction.belongsTo(models.Payout, {
      as:         'payout',
      foreignKey: 'payoutId',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });
  };

  return WalletTransaction;
};