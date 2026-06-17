'use strict';

module.exports = (sequelize, DataTypes) => {
  const Product = sequelize.define(
    'Product',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      title: {
        type:      DataTypes.STRING,
        allowNull: false,
        // (seeds, scripts, autres services qui utilisent le model directement)
        validate: {
          notEmpty: { msg: 'Le titre ne peut pas être vide' },
          len:      { args: [2, 255], msg: 'Le titre doit contenir entre 2 et 255 caractères' },
        },
      },

      description: {
        type:      DataTypes.TEXT,
        allowNull: true,
      },

      price: {
        type:      DataTypes.INTEGER, // en XAF, entier
        allowNull: false,
        validate: {
          min: { args: [1], msg: 'Le prix doit être > 0' },
        },
      },

      sellerId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },

      stock: {
        type:         DataTypes.INTEGER,
        defaultValue: 0,
        allowNull:    false,
        validate: {
          min: { args: [0], msg: 'Le stock doit être >= 0' },
        },
      },

      categoryId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },

      isActive: {
        type:         DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull:    false,
      },

      // automatiquement ce champ. On le déclare explicitement ici pour
      // plus de clarté mais Sequelize le gère tout seul.
      // Sans paranoid: true, product.destroy() = hard delete réel.
      // Avec paranoid: true, product.destroy() = soft delete (deletedAt = NOW()).
      // Les CartItems et Orders liés à un produit supprimé restent intacts.
    },
    {
      tableName:  'products',
      timestamps: true,

      // product.destroy()      → set deletedAt = NOW()
      // Product.findAll()      → WHERE deletedAt IS NULL (auto)
      // Product.findAll({ paranoid: false }) → retourne TOUT (admin)
      // Product.restore()      → reset deletedAt = NULL
      paranoid: true,

      // Sans index → full table scan à chaque requête getProducts
      indexes: [
        // Filtre de base sur toutes les listes publiques
        { fields: ['isActive'] },
        // Filtre "mes produits" (seller dashboard)
        { fields: ['sellerId'] },
        // Filtre par catégorie
        { fields: ['categoryId'] },
        // Filtre par prix (range queries)
        { fields: ['price'] },
        // Index composite : liste publique triée par date (cas le plus fréquent)
        { fields: ['isActive', 'createdAt'] },
        // Index composite : produits d'un seller actifs
        { fields: ['sellerId', 'isActive'] },
        // Index composite : produits d'une catégorie actifs
        { fields: ['categoryId', 'isActive'] },
      ],
    }
  );

  Product.associate = (models) => {
    // qui a des produits (intégrité référentielle).
    // Si on veut supprimer un user, il faut d'abord désactiver/supprimer
    // ses produits. C'est le comportement correct pour une marketplace.
    Product.belongsTo(models.User, {
      as:          'seller',
      foreignKey:  'sellerId',
      onDelete:    'RESTRICT',
      onUpdate:    'CASCADE',
    });

    Product.belongsTo(models.Category, {
      as:         'category',
      foreignKey: 'categoryId',
      onDelete:   'RESTRICT', // on ne peut pas supprimer une catégorie qui a des produits
      onUpdate:   'CASCADE',
    });

    // hard-deleté (paranoid: false + force: true), les CartItems liés
    // sont nettoyés. En soft delete normal, les CartItems restent
    // (syncCartItems les marquera isAvailable: false).
    Product.hasMany(models.CartItem, {
      as:         'cartItems',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    Product.hasMany(models.ProductImage, {
      as:         'images',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    Product.hasMany(models.ProductVariant, {
      as:         'variants',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    Product.hasMany(models.Review, {
      as:         'reviews',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return Product;
};