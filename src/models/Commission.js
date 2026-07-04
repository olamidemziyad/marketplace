'use strict';


const { COMMISSION_TYPE } = require('../utils/constants');

module.exports = (sequelize, DataTypes) => {
  const Commission = sequelize.define(
    'Commission',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      orderId: {
        type:      DataTypes.UUID,
        allowNull: false,
        unique:    true,
      },

      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },

      paymentId: {
        type:      DataTypes.UUID,
        allowNull: true,
      },

      // sur remboursement. Utilise COMMISSION_TYPE de constants.js.
      type: {
        type:         DataTypes.ENUM(...Object.values(COMMISSION_TYPE)),
        allowNull:    false,
        defaultValue: COMMISSION_TYPE.SALE,
        comment:      "'sale' = commission prélevée, 'refund' = restitution sur remboursement",
      },

      grossAmount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { min: 0 },
      },

      platformFee: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { min: 0 },
      },

      netSellerAmount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
      },

      currency: {
        type:         DataTypes.STRING(3),
        allowNull:    false,
        defaultValue: 'XAF',
      },

      // Les 3 statuts sont internes au cycle de vie de la commission
      status: {
        type:         DataTypes.ENUM('accrued', 'settled', 'reversed'),
        allowNull:    false,
        defaultValue: 'settled',
      },

      settledAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },

      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName:  'commissions',
      timestamps: true,
      paranoid:   true,

      indexes: [
        { unique: true, fields: ['orderId'] },
        { fields: ['sellerId'] },
        { fields: ['status'] },
        { fields: ['type'] },
        { fields: ['deletedAt'] },
      ],
    }
  );

  Commission.associate = (models) => {
    Commission.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
    Commission.belongsTo(models.User, {
      as:         'seller',
      foreignKey: 'sellerId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
    Commission.belongsTo(models.Payment, {
      as:         'payment',
      foreignKey: 'paymentId',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });
  };

  return Commission;
};