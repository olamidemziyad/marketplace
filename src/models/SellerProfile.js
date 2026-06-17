'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SellerProfile = sequelize.define(
    'SellerProfile',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      userId: {
        type:      DataTypes.UUID,
        allowNull: false,
        // unique géré uniquement dans indexes[] — pas de doublon
      },

      shopName: {
        type:      DataTypes.STRING,
        allowNull: false,
      },

      cniNumber: {
        type:      DataTypes.STRING,
        allowNull: true,
        comment:   "Numéro de Carte Nationale d'Identité ou Passeport",
      },

      cniDocumentUrl: {
        type:      DataTypes.STRING,
        allowNull: true,
        comment:   "URL Cloudinary du scan de la pièce d'identité",
      },

      rccm: {
        type:      DataTypes.STRING,
        allowNull: true,
        comment:   'Registre du Commerce et du Crédit Mobilier (optionnel)',
      },

      status: {
        type:         DataTypes.ENUM('pending', 'approved', 'rejected', 'suspended'),
        defaultValue: 'pending',
        allowNull:    false,
      },
    },
    {
      tableName:  'seller_profiles',
      timestamps: true,
      paranoid:   true,           //  soft delete activé (deletedAt)
      indexes: [
        { unique: true, fields: ['userId'] },
        { fields: ['status'] },
        { fields: ['deletedAt'] },
      ],
    }
  );

  SellerProfile.associate = (models) => {
    SellerProfile.belongsTo(models.User, {
      foreignKey: 'userId',
      as:         'user',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return SellerProfile;
};