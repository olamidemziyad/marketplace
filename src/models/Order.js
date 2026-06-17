'use strict';

const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Order = sequelize.define("Order", {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    orderNumber: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: true,
      comment: 'Numéro de commande unique (ex: ORD-20250124-ABC123)',
    },

    sessionId: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: "Groupe les commandes d'un même achat multi-vendeurs",
    },

    buyerId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },

    sellerId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
      comment: "Référence l'utilisateur vendeur",
    },

    addressId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'addresses',
        key: 'id',
      },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    },

    status: {
      type: DataTypes.ENUM(
        'pending',
        'paid',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'completed',
        'disputed',
        'cancelled',
        'refunded'
      ),
      defaultValue: 'pending',
      allowNull: false,
    },

    paymentIntentId: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Identifiant transaction provider (legacy)',
    },

    paymentId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'payments',
        key: 'id',
      },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
      comment: 'Référence vers la table Payments (Mobile Money)',
    },

    subtotal: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0 },
      comment: 'Total des produits sans frais',
    },

    shippingFee: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Frais de livraison pour ce vendeur',
    },

    platformFee: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Commission de la plateforme (ex: 10% du subtotal)',
    },

    totalAmount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0 },
      comment: 'Total final: subtotal + shippingFee',
    },

    sellerAmount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Montant qui revient au vendeur (subtotal - platformFee)',
    },

    customerNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Notes du client pour le vendeur',
    },

    trackingNumber: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: 'Numéro de suivi de livraison',
    },

    cancelReason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Raison de l'annulation de la commande",
    },

    cancelledAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    deliveredAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    disputeReason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    disputedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'orders',
    timestamps: true,
    paranoid: true,
    indexes: [
      { fields: ['orderNumber'] },
      { fields: ['sessionId'] },
      { fields: ['buyerId'] },
      { fields: ['sellerId'] },
      { fields: ['addressId'] },
      { fields: ['paymentId'] },
      { fields: ['status'] },
      { fields: ['createdAt'] },
      { fields: ['deletedAt'] },
    ],
    hooks: {
      beforeCreate: (order) => {
        const subtotal    = parseInt(order.subtotal,    10) || 0;
        const platformFee = parseInt(order.platformFee, 10) || 0;
        order.sellerAmount = Math.round(subtotal - platformFee);
      },
      beforeUpdate: (order) => {
        if (order.changed('subtotal') || order.changed('platformFee')) {
          const subtotal    = parseInt(order.subtotal,    10) || 0;
          const platformFee = parseInt(order.platformFee, 10) || 0;
          order.sellerAmount = Math.round(subtotal - platformFee);
        }
      },
    },
  });

  Order.associate = (models) => {
    Order.belongsTo(models.User, {
      as: 'buyer',
      foreignKey: 'buyerId',
    });

    Order.belongsTo(models.User, {
      as: 'seller',
      foreignKey: 'sellerId',
    });

    Order.belongsTo(models.Address, {
      as: 'address',
      foreignKey: 'addressId',
    });

    Order.belongsTo(models.Payment, {
      as: 'payment',
      foreignKey: 'paymentId',
    });

    Order.hasMany(models.OrderItem, {
      as: 'items',
      foreignKey: 'orderId',
      onDelete: 'CASCADE',
    });

    Order.hasMany(models.Return, {
      as: 'returns',
      foreignKey: 'orderId',
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    Order.hasMany(models.Refund, {
      as: 'refunds',
      foreignKey: 'orderId',
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    Order.hasOne(models.Commission, {
      as: 'commission',
      foreignKey: 'orderId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    Order.hasOne(models.Delivery, {
      as: 'delivery',
      foreignKey: 'orderId',
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });
  };

  return Order;
};
