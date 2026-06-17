'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WebhookEvent = sequelize.define(
    'WebhookEvent',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },

      provider: {
        type:      DataTypes.STRING(32),
        allowNull: false,
      },

      source: {
        type:      DataTypes.STRING(64),
        allowNull: false,
      },

      eventId: {
        type:      DataTypes.STRING(128),
        allowNull: true,
      },

      eventKey: {
        type:      DataTypes.STRING(255),
        allowNull: false,
        unique:    true, // contrainte unique portée ici — pas répétée dans indexes[]
      },

      paymentId: {
        type:       DataTypes.UUID,
        allowNull:  true,
        references: { model: 'payments', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
      },

      orderId: {
        type:       DataTypes.UUID,
        allowNull:  true,
        references: { model: 'orders', key: 'id' },
        onDelete:   'SET NULL',
        onUpdate:   'CASCADE',
      },

      status: {
        type:         DataTypes.ENUM('received', 'processed', 'failed', 'duplicate'),
        allowNull:    false,
        defaultValue: 'received',
      },

      payload: {
        type:      DataTypes.JSON,
        allowNull: true,
      },

      errorMessage: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },

      processedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName:  'webhook_events',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { fields: ['provider'] },
        { fields: ['status'] },
        { fields: ['paymentId'] },
        { fields: ['orderId'] },
        { fields: ['deletedAt'] },
      ],
    }
  );

  WebhookEvent.associate = (models) => {
    WebhookEvent.belongsTo(models.Payment, {
      as:         'payment',
      foreignKey: 'paymentId',
      onDelete:   'SET NULL',
    });

    WebhookEvent.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'SET NULL',
    });
  };

  return WebhookEvent;
};