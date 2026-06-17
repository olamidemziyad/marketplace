'use strict';

const { Op } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const ProductImage = sequelize.define(
    'ProductImage',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },

      productId: {
        type:      DataTypes.UUID,
        allowNull: false,
      },

      url: {
        type:      DataTypes.STRING(500),
        allowNull: false,
        validate: {
          notEmpty: { msg: "L'URL de l'image ne peut pas être vide" },
        },
      },

      publicId: {
        type:      DataTypes.STRING(255),
        allowNull: false,
        validate: {
          notEmpty: { msg: 'Le publicId Cloudinary ne peut pas être vide' },
        },
      },

      isPrimary: {
        type:         DataTypes.BOOLEAN,
        defaultValue: false,
        allowNull:    false,
      },

      order: {
        type:         DataTypes.INTEGER,
        allowNull:    false,
        defaultValue: 0,
        validate: {
          min: { args: [0], msg: "L'ordre doit être >= 0" },
        },
      },

      width:  { type: DataTypes.INTEGER, allowNull: true },
      height: { type: DataTypes.INTEGER, allowNull: true },
      format: { type: DataTypes.STRING(10), allowNull: true },
      size:   { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName:  'product_images',
      timestamps: true,

      indexes: [
        // Index simple productId — requis pour toutes les requêtes images d'un produit
        { fields: ['productId'] },
        // La requête "image principale d'un produit" est exécutée à chaque
        // liste de produits — sans index composite c'est un scan de toutes
        // les images du produit
        { fields: ['productId', 'isPrimary'] },
        // Index order — utilisé pour le tri
        { fields: ['order'] },
      ],

      hooks: {
        // pour garantir l'atomicité du "un seul isPrimary par produit"
        // Si options.transaction est undefined (création directe hors HTTP),
        // le update se fait sans transaction — comportement attendu pour les seeds
        beforeCreate: async (image, options) => {
          if (image.isPrimary) {
            await ProductImage.update(
              { isPrimary: false },
              {
                where: {
                  productId: image.productId,
                  isPrimary: true,
                },
                transaction: options.transaction ?? null,
              }
            );
          }
        },

        beforeUpdate: async (image, options) => {
          if (image.changed('isPrimary') && image.isPrimary) {
            await ProductImage.update(
              { isPrimary: false },
              {
                where: {
                  productId: image.productId,
                  isPrimary: true,
                  id: { [Op.ne]: image.id },
                },
                transaction: options.transaction ?? null,
              }
            );
          }
        },
      },
    }
  );

  ProductImage.associate = (models) => {
    ProductImage.belongsTo(models.Product, {
      as:         'product',
      foreignKey: 'productId',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return ProductImage;
};