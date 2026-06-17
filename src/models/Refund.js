'use strict';

module.exports = (sequelize, DataTypes) => {
  const Refund = sequelize.define(
    'Refund',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },
      paymentId: {
        type:       DataTypes.UUID,
        allowNull:  false,
        references: { model: 'payments', key: 'id' },
        onDelete:   'RESTRICT',
        onUpdate:   'CASCADE',
      },
      orderId: {
        type:       DataTypes.UUID,
        allowNull:  false,
        references: { model: 'orders', key: 'id' },
        onDelete:   'RESTRICT',
        onUpdate:   'CASCADE',
      },
      reference: {
        type:      DataTypes.STRING(64),
        allowNull: false,
        unique:    true,
        comment:   'Référence interne unique ex: REF-<uuid>',
      },
      amount: {
        type:      DataTypes.INTEGER,
        allowNull: false,
        validate:  { min: 1 },
        comment:   'Montant remboursé en XAF',
      },
      currency: {
        type:         DataTypes.STRING(3),
        allowNull:    false,
        defaultValue: 'XAF',
      },
      status: {
        type:         DataTypes.ENUM('requested', 'processing', 'refunded', 'failed'),
        allowNull:    false,
        defaultValue: 'requested',
      },
      reason: {
        type:      DataTypes.TEXT,
        allowNull: true,
        comment:   'Motif du remboursement',
      },
      providerRefundId: {
        type:      DataTypes.STRING(128),
        allowNull: true,
        comment:   'ID retourné par PawaPay après soumission',
      },
      providerStatus: {
        type:      DataTypes.STRING(64),
        allowNull: true,
        comment:   'Statut brut retourné par PawaPay',
      },
      failureReason: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
      requestedAt: {
        type:         DataTypes.DATE,
        allowNull:    false,
        defaultValue: DataTypes.NOW,
      },
      refundedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName:  'refunds',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { fields: ['paymentId'] },
        { fields: ['orderId'] },
        { fields: ['status'] },
        { unique: true, fields: ['reference'] },
      ],
    }
  );

  Refund.associate = (models) => {
    Refund.belongsTo(models.Payment, {
      as:          'payment',
      foreignKey:  'paymentId',
      onDelete:    'RESTRICT',
      onUpdate:    'CASCADE',
    });

    Refund.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });
  };

  return Refund;
};
