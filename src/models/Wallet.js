'use strict';

module.exports = (sequelize, DataTypes) => {
  const Wallet = sequelize.define(
    'Wallet',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      sellerId: {
        type: DataTypes.UUID,
        allowNull: false,
        // unique géré via indexes[] ci-dessous — pas de doublon ici
      },
      balance: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
          isInt: true,
        },
      },
      currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: 'XAF',
      },
      status: {
        type: DataTypes.ENUM('active', 'frozen'),
        allowNull: false,
        defaultValue: 'active',
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'wallets',
      timestamps: true,
      paranoid: true,
      indexes: [
        { unique: true, fields: ['sellerId'] },
      ],
    }
  );

  Wallet.associate = (models) => {
    Wallet.belongsTo(models.User, {
      as: 'seller',
      foreignKey: 'sellerId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    Wallet.hasMany(models.WalletTransaction, {
      as: 'transactions',
      foreignKey: 'walletId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
  };

  return Wallet;
};