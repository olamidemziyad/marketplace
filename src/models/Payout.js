'use strict';


module.exports = (sequelize, DataTypes) => {
  const Payout = sequelize.define(
    'Payout',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },
      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },
      reference: {
        type:      DataTypes.STRING(64),
        allowNull: false,
        unique:    true,
      },
      amount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        comment:   'Montant en XAF (entier, pas de décimales)',
      },
      currency: {
        type:         DataTypes.STRING(3),
        allowNull:    false,
        defaultValue: 'XAF',
      },
      paymentMethod: {
        type:      DataTypes.STRING(32),
        allowNull: false,
        comment:   'Ex: pawapay',
      },
      phoneNumber: {
        type:      DataTypes.STRING(20),
        allowNull: false,
        comment:   'Numéro mobile money du vendeur au moment du payout',
      },
      correspondent: {
        type:      DataTypes.STRING(50),
        allowNull: false,
        comment:   'Ex: MTN_MOMO_CMR, ORANGE_CMR',
      },
      providerPayoutId: {
        type:      DataTypes.STRING(128),
        allowNull: true,
        comment:   'ID retourné par PawaPay après soumission',
      },
      status: {
        type:         DataTypes.ENUM('requested', 'processing', 'paid', 'failed'),
        allowNull:    false,
        defaultValue: 'requested',
      },
      requestedAt: {
        type:         DataTypes.DATE,
        allowNull:    false,
        defaultValue: DataTypes.NOW,
      },
      paidAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
      failureReason: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName:  'payouts',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { fields: ['sellerId'] },
        { fields: ['status'] },
        { unique: true, fields: ['reference'] },
      ],
    }
  );

  Payout.associate = (models) => {
    Payout.belongsTo(models.User, {
      as:         'seller',
      foreignKey: 'sellerId',
      onDelete:   'RESTRICT',
    });

    Payout.hasMany(models.PayoutOrder, {
      as:         'items',
      foreignKey: 'payoutId',
      onDelete:   'CASCADE',
    });

    Payout.hasMany(models.WalletTransaction, {
      as:         'walletTransactions',
      foreignKey: 'payoutId',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });
  };

  return Payout;
};