'use strict';


module.exports = (sequelize, DataTypes) => {
  const Cart = sequelize.define(
    'Cart',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      userId: {
        type:      DataTypes.UUID,
        allowNull: false,
        // Avec paranoid: true, un user peut avoir plusieurs lignes cart
        // (une active + des soft-deleted). L'unicité doit être gérée
        // en application via getOrCreateCart(), pas via contrainte DB
        // qui bloque les enregistrements paranoid supprimés.
        // La contrainte unique est dans les indexes ci-dessous
        // avec une condition WHERE deletedAt IS NULL (via migration).
      },

      status: {
        type:         DataTypes.ENUM('active', 'abandoned', 'converted'),
        defaultValue: 'active',
        allowNull:    false,
      },

      totalItems: {
        type:         DataTypes.INTEGER,
        defaultValue: 0,
        allowNull:    false,
        validate:     { min: 0 },
      },

      subtotal: {
        type:         DataTypes.INTEGER, // entier XAF (pas de centimes flottants)
        defaultValue: 0,
        allowNull:    false,
        validate:     { min: 0 },
      },

      lastActivityAt: {
        type:         DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        allowNull:    false,
      },

      expiresAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName:  'carts',
      timestamps: true,
      // Permet de retrouver l'historique des paniers abandonnés / convertis
      // et de faire des analyses de conversion sans perdre de données.
      paranoid:   true,

      indexes: [
        { fields: ['userId'] },
        { fields: ['status'] },
        { fields: ['lastActivityAt'] },
        { fields: ['deletedAt'] },
        // Index composite pour les crons abandonnedCart
        { fields: ['status', 'lastActivityAt'] },
      ],
    }
  );

  Cart.associate = (models) => {
    Cart.belongsTo(models.User, {
      foreignKey: 'userId',
      as:         'user',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    Cart.hasMany(models.CartItem, {
      foreignKey: 'cartId',
      as:         'items',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return Cart;
};