'use strict';

module.exports = (sequelize, DataTypes) => {
  const Review = sequelize.define(
    'Review',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      productId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      buyerId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      rating: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1, max: 5 },
      },
      comment: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      verifiedPurchase: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isVisible: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      moderatedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      moderationReason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'reviews',
      timestamps: true,
      paranoid: true,          // ← soft delete activé
      indexes: [
        { fields: ['productId'] },
        { fields: ['buyerId'] },
        { fields: ['rating'] },
        { unique: true, fields: ['productId', 'buyerId'] },
      ],
    }
  );

  Review.associate = (models) => {
    Review.belongsTo(models.Product, {
      as: 'product',
      foreignKey: 'productId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    Review.belongsTo(models.User, {
      as: 'buyer',
      foreignKey: 'buyerId',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
  };

  return Review;
};