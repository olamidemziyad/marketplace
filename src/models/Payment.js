'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Payment = sequelize.define(
    'Payment',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },

      orderId: {
        type:       DataTypes.UUID,
        allowNull:  true,
        references: { model: 'orders', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
        field:      'orderId',
      },

      userId: {
        type:       DataTypes.UUID,
        allowNull:  false,
        references: { model: 'users', key: 'id' },
        onDelete:   'RESTRICT',
        onUpdate:   'CASCADE',
        field:      'userId',
      },

      sessionId: {
        type:      DataTypes.UUID,
        allowNull: true,
        field:     'sessionId',
      },

      paymentMethod: {
        type:      DataTypes.ENUM('pawapay'),
        allowNull: false,
        field:     'paymentMethod',
      },

      amount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { min: 0 },
      },

      currency: {
        type:         DataTypes.STRING(3),
        allowNull:    false,
        defaultValue: 'XAF',
      },

      status: {
        type: DataTypes.ENUM(
          'pending', 'processing', 'success',
          'failed', 'cancelled', 'refunded'
        ),
        defaultValue: 'pending',
        allowNull:    false,
      },

      providerTransactionId: {
        type:      DataTypes.STRING(255),
        unique:    true,
        allowNull: true,
        field:     'providerTransactionId',
      },

      phoneNumber: {
        type:      DataTypes.STRING(30),
        allowNull: true,
        field:     'phoneNumber',
      },

      transactionFee: {
        type:         DataTypes.INTEGER,
        allowNull:    false,
        defaultValue: 0,
        field:        'transactionFee',
      },

      netAmount: {
        type:      DataTypes.INTEGER,
        allowNull: true,
        field:     'netAmount',
      },

      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },

      failureReason: {
        type:      DataTypes.TEXT,
        allowNull: true,
        field:     'failureReason',
      },

      verifiedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
        field:     'verifiedAt',
      },

      processedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
        field:     'processedAt',
      },

      webhookPayload: {
        type:      DataTypes.JSON,
        allowNull: true,
        field:     'webhookPayload',
      },

      ipAddress: {
        type:      DataTypes.STRING(45),
        allowNull: true,
        field:     'ipAddress',
      },

      userAgent: {
        type:      DataTypes.TEXT,
        allowNull: true,
        field:     'userAgent',
      },
    },
    {
      tableName:  'payments',
      timestamps: true,
      paranoid:   true,

      indexes: [
        { fields: ['userId'] },
        { fields: ['orderId'] },
        { fields: ['sessionId'] },
        { fields: ['status'] },
        { fields: ['createdAt'] },
        { fields: ['providerTransactionId'] },
        { fields: ['deletedAt'] },
      ],
    }
  );

  Payment.associate = (models) => {
    Payment.belongsTo(models.Order, {
      foreignKey: 'orderId',
      as:         'order',
      onDelete:   'SET NULL',
    });

    Payment.belongsTo(models.User, {
      foreignKey: 'userId',
      as:         'user',
      onDelete:   'RESTRICT',
    });

    Payment.hasMany(models.Commission, {
      foreignKey: 'paymentId',
      as:         'commissions',
      onDelete:   'SET NULL',
      onUpdate:   'CASCADE',
    });

    Payment.hasMany(models.Refund, {
      as:         'refunds',
      foreignKey: 'paymentId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });
  };

  return Payment;
}; 
