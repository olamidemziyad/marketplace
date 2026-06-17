'use strict';

const { DataTypes } = require('sequelize');

/**
 * Génère un slug depuis un nom — gère les accents et caractères spéciaux français.
 * Ex : "Électronique & Téléphonie" → "electronique-telephonie"
 */
const generateSlug = (name) =>
  name
    .toString()
    .normalize('NFD')                   // décompose les caractères accentués
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')           // espaces/underscores → tiret
    .replace(/-{2,}/g, '-')            // tirets multiples → un seul
    .replace(/^-+|-+$/g, '');

module.exports = (sequelize) => {
  const Category = sequelize.define(
    'Category',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },

      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
          notEmpty: { msg: 'Le nom de la catégorie est requis' },
          len: {
            args: [2, 100],
            msg: 'Le nom doit contenir entre 2 et 100 caractères',
          },
        },
      },

      slug: {
        type: DataTypes.STRING(120),
        allowNull: false,
        unique: { msg: 'Ce slug existe déjà' },
        validate: {
          notEmpty: { msg: 'Le slug est requis' },
          is: {
            args: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
            msg: 'Le slug doit être en minuscules avec des tirets (ex: electronique-phone)',
          },
        },
      },

      description: {
        type: DataTypes.TEXT,
        //           incohérent avec le validator qui le marque optionnel.
        allowNull: true,
      },

      parentId: {
        type: DataTypes.UUID,
        allowNull: true,
        validate: {
          isUUID: {
            args: 4,
            msg: "L'ID parent doit être un UUID valide",
          },
        },
      },

      imageUrl: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "URL de l'icône/image de la catégorie",
      },

      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: {},
        comment:
          'Données additionnelles — ex: { color: "#FF5733", icon: "phone", order: 1 }',
      },

      isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false,
      },
    },
    {
      tableName: 'categories',
      timestamps: true,

      paranoid: true,

      indexes: [
        { unique: true, fields: ['slug'] },
        { fields: ['parentId'] },
        { fields: ['isActive'] },
        { fields: ['deletedAt'] },
      ],

      hooks: {
        /**
         * beforeValidate — s'exécute avant la validation Sequelize.
         * Génère le slug depuis le nom si aucun slug explicite n'est fourni.
         * Placé ici pour que le slug auto soit présent lors de la validation du champ.
         */
        beforeValidate(category) {
          if (!category.slug && category.name) {
            category.slug = generateSlug(category.name);
          }
        },

        /**
         * beforeCreate — s'exécute après la validation, avant l'INSERT.
         * Ex : "electronique" déjà pris → "electronique-2", puis "electronique-3"…
         */
        async beforeCreate(category, options) {
          await ensureUniqueSlug(category, options);
        },

        /**
         * beforeUpdate — s'exécute après la validation, avant l'UPDATE.
         * slug explicite n'a été fourni dans la requête.
         */
        async beforeUpdate(category, options) {
          if (category.changed('name') && !category.changed('slug')) {
            category.slug = generateSlug(category.name);
            await ensureUniqueSlug(category, options);
          }
        },
      },
    },
  );

  /**
   * Assure l'unicité du slug en DB.
   * Vérifie aussi les enregistrements soft-deleted (paranoid: false) pour éviter
   * les collisions avec des catégories supprimées logiquement.
   *
   * @param {Model}  category  - Instance Sequelize en cours de création/mise à jour
   * @param {object} options   - Options Sequelize (contient la transaction courante)
   */
  async function ensureUniqueSlug(category, options) {
    const baseSlug = category.slug;
    let slug = baseSlug;
    let counter = 1;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // eslint-disable-next-line no-await-in-loop
      const existing = await Category.findOne({
        where: { slug },
        transaction: options?.transaction ?? null,
        paranoid: false, // inclut les soft-deleted pour éviter les collisions futures
      });

      // Slot libre OU c'est la catégorie elle-même (update) → on garde ce slug
      if (!existing || existing.id === category.id) break;

      counter += 1;
      slug = `${baseSlug}-${counter}`;
    }

    category.slug = slug;
  }

  // Associations
  Category.associate = function (models) {
    // Auto-relation pour les sous-catégories
    Category.hasMany(models.Category, {
      as: 'subcategories',
      foreignKey: 'parentId',
      //           ne doit pas pouvoir être supprimée (même logique que products).
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    Category.belongsTo(models.Category, {
      as: 'parent',
      foreignKey: 'parentId',
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    // Une catégorie a plusieurs produits
    Category.hasMany(models.Product, {
      foreignKey: 'categoryId',
      onDelete: 'RESTRICT', // inchangé — déjà correct
      onUpdate: 'CASCADE',
    });
  };

  return Category;
};