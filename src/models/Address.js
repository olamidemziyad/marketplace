'use strict';

const { DataTypes, Op } = require('sequelize');

module.exports = (sequelize) => {
  const Address = sequelize.define('Address', {
    id: {
      type:         DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey:   true,
      allowNull:    false,
    },

    userId: {
      type:       DataTypes.UUID,
      allowNull:  false,
      references: { model: 'users', key: 'id' },
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    },

    label: {
      type:      DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: { msg: "Le libellé de l'adresse est requis" },
        len:      { args: [2, 50], msg: 'Le libellé doit contenir entre 2 et 50 caractères' },
      },
    },

    fullName: {
      type:      DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Le nom complet est requis' },
        len:      { args: [2, 100], msg: 'Le nom doit contenir entre 2 et 100 caractères' },
      },
    },

    phone: {
      type:      DataTypes.STRING(20),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Le numéro de téléphone est requis' },
        is:       { args: /^[+]?[0-9\s\-()]+$/, msg: 'Numéro de téléphone invalide' },
      },
    },

    line1: {
      type:      DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: { msg: "L'adresse (ligne 1) est requise" },
        len:      { args: [5, 255], msg: "L'adresse doit contenir entre 5 et 255 caractères" },
      },
    },

    line2: {
      type:      DataTypes.STRING(255),
      allowNull: true,
    },

    city: {
      type:      DataTypes.ENUM(
        'Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Maroua',
        'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Buea', 'Autre'
      ),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'La ville est requise' },
        isIn: {
          args: [['Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Maroua',
                  'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Buea', 'Autre']],
          msg:  'Ville non prise en charge.',
        },
      },
    },

    landmark: {
      type:      DataTypes.STRING(255),
      allowNull: true,
      comment:   'Repère visuel pour le livreur (ex: Face pharmacie X)',
    },

    deliveryMethod: {
      type:         DataTypes.ENUM('home_delivery', 'agency_pickup'),
      defaultValue: 'home_delivery',
      allowNull:    false,
    },

    region: {
      type:      DataTypes.STRING(100),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'La région est requise' },
      },
    },

    country: {
      type:         DataTypes.STRING(50),
      allowNull:    false,
      defaultValue: 'Cameroun',
    },

    isDefault: {
      type:         DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull:    false,
    },

    deliveryInstructions: {
      type:      DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName:  'addresses',
    timestamps: true,
    paranoid:   true,

    indexes: [
      { fields: ['userId'] },
      { fields: ['isDefault'] },
      { fields: ['city'] },
      { fields: ['deletedAt'] },
    ],

    hooks: {
      // La transaction atomique complète est gérée dans address.service.js
      beforeCreate: async (address, options) => {
        if (address.isDefault) {
          await Address.update(
            { isDefault: false },
            {
              where:       { userId: address.userId, isDefault: true },
              transaction: options.transaction,
            }
          );
        }
      },

      beforeUpdate: async (address, options) => {
        if (address.changed('isDefault') && address.isDefault) {
          await Address.update(
            { isDefault: false },
            {
              where: {
                userId:    address.userId,
                isDefault: true,
                id:        { [Op.ne]: address.id },
              },
              transaction: options.transaction,
            }
          );
        }
      },
    },
  });

  Address.associate = (models) => {
    Address.belongsTo(models.User, {
      foreignKey: 'userId',
      as:         'user',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return Address;
};