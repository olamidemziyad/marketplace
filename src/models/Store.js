'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Store = sequelize.define(
    'Store',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      sellerId: {
        type: DataTypes.UUID,
        allowNull: false,
        // unique géré uniquement dans indexes[] — pas de doublon
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      slug: {
        type: DataTypes.STRING(140),
        allowNull: false,
        // unique géré uniquement dans indexes[] — pas de doublon
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      logoUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      bannerUrl: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'stores',
      timestamps: true,
      paranoid: true,           //  soft delete activé (deletedAt)
      indexes: [
        { unique: true, fields: ['sellerId'] },
        { unique: true, fields: ['slug'] },
        { fields: ['isActive'] },
        { fields: ['deletedAt'] },
      ],
    }
  );

  Store.associate = (models) => {
    Store.belongsTo(models.User, {
      foreignKey: 'sellerId',
      as: 'seller',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
  };

  return Store;
};