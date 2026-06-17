'use strict';


module.exports = (sequelize, DataTypes) => {
  const Delivery = sequelize.define(
    'Delivery',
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
        references: {
          model: 'orders',
          key:   'id',
        },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key:   'id',
        },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      buyerId: {
        type:      DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key:   'id',
        },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      },
      carrier: {
        type:      DataTypes.STRING(120),
        allowNull: true,
      },
      trackingNumber: {
        type:      DataTypes.STRING(120),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM(
          'pending',
          'assigned',
          'in_transit',
          'delivered',
          'failed',
          'returned',
          'cancelled'
        ),
        allowNull:    false,
        defaultValue: 'pending',
      },
      estimatedDeliveryAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
      deliveredAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
      slaHours: {
        type:      DataTypes.INTEGER,
        allowNull: true,
      },
      isDelayed: {
        type:         DataTypes.BOOLEAN,
        allowNull:    false,
        defaultValue: false,
      },
      currentLocation: {
        type:      DataTypes.STRING(255),
        allowNull: true,
      },
      // TEXT conservé volontairement (pas de troncature sur les notes longues).
      // Le validator Joi limite déjà la saisie à 1 000 caractères côté API.
      notes: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
      // deletedAt est géré automatiquement par paranoid: true.
      // Ne pas le déclarer manuellement pour éviter les conflits Sequelize.
    },
    {
      tableName:  'deliveries',
      timestamps: true,
      paranoid:   true,
      indexes: [
        { unique: true, fields: ['orderId'] },
        { fields: ['sellerId'] },
        { fields: ['buyerId'] },
        { fields: ['status'] },
      ],
    }
  );

  Delivery.associate = (models) => {
    Delivery.belongsTo(models.Order, {
      as:         'order',
      foreignKey: 'orderId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });

    Delivery.belongsTo(models.User, {
      as:         'seller',
      foreignKey: 'sellerId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });

    Delivery.belongsTo(models.User, {
      as:         'buyer',
      foreignKey: 'buyerId',
      onDelete:   'RESTRICT',
      onUpdate:   'CASCADE',
    });
  };

  return Delivery;
};