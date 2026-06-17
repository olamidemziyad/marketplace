'use strict';

module.exports = (sequelize, DataTypes) => {
  const ProductVariant = sequelize.define(
    'ProductVariant',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      productId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },

      sku: {
        type:      DataTypes.STRING(80),
        allowNull: true,
        // avoir le même SKU sur toute la plateforme
        unique: {
          name: 'product_variants_sku_unique',
          msg:  'Ce SKU est déjà utilisé',
        },
      },

      optionName: {
        type:      DataTypes.STRING(80),
        allowNull: false,
        validate: {
          notEmpty: { msg: "optionName ne peut pas être vide" },
        },
      },

      optionValue: {
        type:      DataTypes.STRING(120),
        allowNull: false,
        validate: {
          notEmpty: { msg: "optionValue ne peut pas être vide" },
        },
      },

      additionalPrice: {
        type:         DataTypes.INTEGER,
        allowNull:    false,
        defaultValue: 0,
        // mais on limite à -product.price pour éviter un prix total négatif
        // Cette validation se fait dans le service — ici on autorise >= -9999999
        validate: {
          min: { args: [-9999999], msg: 'Prix additionnel invalide' },
        },
      },

      stock: {
        type:         DataTypes.INTEGER,
        allowNull:    false,
        defaultValue: 0,
        validate: {
          min: { args: [0], msg: 'Le stock doit être >= 0' },
        },
      },

      isActive: {
        type:         DataTypes.BOOLEAN,
        allowNull:    false,
        defaultValue: true,
      },

      metadata: {
        type:      DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName:  'product_variants',
      timestamps: true,

      indexes: [
        // Index simple productId — requis pour listByProductId
        { fields: ['productId'] },

        { fields: ['isActive'] },

        // Index composite optionName + optionValue — utilisé pour la recherche
        { fields: ['optionName', 'optionValue'] },

        // Un seller ne peut pas créer deux variants identiques "Taille / XL"
        // pour le même produit — avant rien n'empêchait les doublons
        {
          unique: true,
          fields: ['productId', 'optionName', 'optionValue'],
          name:   'product_variants_product_option_unique',
        },

        // "tous les variants actifs d'un produit"
        {
          fields: ['productId', 'isActive'],
          name:   'product_variants_productId_isActive_idx',
        },
      ],
    }
  );

  ProductVariant.associate = (models) => {
    ProductVariant.belongsTo(models.Product, {
      as:         'product',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return ProductVariant;
};