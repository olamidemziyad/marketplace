'use strict';


const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define(
    'User',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      name: {
        type:      DataTypes.STRING,
        allowNull: false,
      },

      email: {
        type:      DataTypes.STRING,
        unique:    true,
        allowNull: false,
      },

      password: {
        type:      DataTypes.STRING,
        allowNull: false,
      },

      role: {
        type:         DataTypes.ENUM('buyer', 'seller', 'admin'),
        defaultValue: 'buyer',
      },

      emailVerifiedAt: {
        type:      DataTypes.DATE,
        allowNull: true,
        comment:   'NULL = non vérifié, DATE = vérifié à cette date',
      },

      emailVerificationToken: {
        type:      DataTypes.STRING,
        allowNull: true,
        comment:   'Token brut envoyé par email pour vérifier le compte',
      },

      refreshToken: {
        // Le token brut est envoyé au client, le hash est stocké en DB
        // pour éviter l'exploitation en cas de compromission de la base
        type:      DataTypes.STRING(64),
        allowNull: true,
        comment:   'Hash SHA-256 du refresh token actif — null après logout',
      },

      isSuspended: {
        type:         DataTypes.BOOLEAN,
        defaultValue: false,
        comment:      'Compte suspendu par un admin',
      },

      resetPasswordToken: {
        // Le token brut est envoyé par email, le hash est stocké en DB
        type:      DataTypes.STRING(64),
        allowNull: true,
        comment:   'Hash SHA-256 du token de réinitialisation du mot de passe',
      },

      resetPasswordExpires: {
        type:      DataTypes.DATE,
        allowNull: true,
        comment:   'Expiration du token de réinitialisation (1h)',
      },

      twoFactorSecret: {
        type:      DataTypes.STRING,
        allowNull: true,
        comment:   'Secret TOTP base32 (speakeasy)',
      },

      twoFactorEnabled: {
        type:         DataTypes.BOOLEAN,
        defaultValue: false,
        comment:      "2FA activée et vérifiée par l'utilisateur",
      },

      loginAttempts: {
        type:         DataTypes.INTEGER,
        defaultValue: 0,
        comment:      'Nombre de tentatives de connexion échouées consécutives',
      },

      lockUntil: {
        type:      DataTypes.DATE,
        allowNull: true,
        comment:   "Compte verrouillé jusqu'à cette date",
      },

      emailNotificationsEnabled: {
        type:         DataTypes.BOOLEAN,
        defaultValue: true,
      },

      lastEmailSentAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName:  'users',
      timestamps: true,
      paranoid:   true,

      indexes: [
        { unique: true, fields: ['email'] },
        { fields: ['role'] },
        { fields: ['isSuspended'] },
        { fields: ['emailVerificationToken'] },
        { fields: ['resetPasswordToken'] },
        { fields: ['refreshToken'] },
        { fields: ['deletedAt'] },             // Requêtes paranoid
      ],
    }
  );

  User.associate = (models) => {
    User.hasOne(models.SellerProfile, {
      foreignKey: 'userId',
      as:         'sellerProfile',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasOne(models.Store, {
      foreignKey: 'sellerId',
      as:         'store',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Order, {
      foreignKey: 'buyerId',
      as:         'orders',
    });

    User.hasMany(models.Delivery, {
      foreignKey: 'sellerId',
      as:         'sellerDeliveries',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Delivery, {
      foreignKey: 'buyerId',
      as:         'buyerDeliveries',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Address, {
      foreignKey: 'userId',
      as:         'addresses',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasOne(models.Cart, {
      foreignKey: 'userId',
      as:         'cart',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Notification, {
      foreignKey: 'userId',
      as:         'notifications',
    });

    User.hasMany(models.Return, {
      foreignKey: 'buyerId',
      as:         'buyerReturns',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Return, {
      foreignKey: 'sellerId',
      as:         'sellerReturns',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Review, {
      foreignKey: 'buyerId',
      as:         'reviews',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasOne(models.Wallet, {
      foreignKey: 'sellerId',
      as:         'wallet',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.Commission, {
      foreignKey: 'sellerId',
      as:         'commissions',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });

    User.hasMany(models.WalletTransaction, {
      foreignKey: 'sellerId',
      as:         'walletTransactions',
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    });
  };

  return User;
};