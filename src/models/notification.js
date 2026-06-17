'use strict';

const { NOTIFICATION_TYPES } = require('../utils/constants');

module.exports = (sequelize, DataTypes) => {
  const Notification = sequelize.define(
    'Notification',
    {
      id: {
        type:         DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey:   true,
      },

      userId: {
        type:      DataTypes.UUID,
        // allowNull: true → notifications système sans destinataire spécifique
        allowNull: true,
      },

      // Avant : n'importe quelle string pouvait être insérée
      // Maintenant : seuls les types déclarés dans NOTIFICATION_TYPES sont acceptés
      type: {
        type:      DataTypes.ENUM(...NOTIFICATION_TYPES),
        allowNull: false,
        validate: {
          isIn: {
            args:  [NOTIFICATION_TYPES],
            msg:   'Type de notification invalide',
          },
        },
      },

      payload: {
        type:      DataTypes.JSON,
        allowNull: true,
      },

      channel: {
        type:         DataTypes.ENUM('in_app', 'email', 'both'),
        defaultValue: 'in_app',
        allowNull:    false,
      },

      // Avant : toujours initialisé à 'pending' même sans email à envoyer
      // Maintenant :
      //   in_app  → emailStatus: null  (pas d'email, pas de statut)
      //   email   → emailStatus: 'pending' puis 'sent' ou 'failed'
      //   both    → emailStatus: 'pending' puis 'sent' ou 'failed'
      emailStatus: {
        type:         DataTypes.ENUM('pending', 'sent', 'failed'),
        defaultValue: null,
        allowNull:    true,
      },

      readAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },

      sentAt: {
        type:      DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName:  'notifications',
      timestamps: true,

      indexes: [
        // Le plus important : notifications non lues d'un user
        // WHERE userId = ? AND readAt IS NULL
        { fields: ['userId'] },
        { fields: ['userId', 'readAt'] },

        // Filtre par type (ex: toutes les notifs payment_failed)
        { fields: ['type'] },

        // Filtre par statut email (pour les retry jobs)
        { fields: ['emailStatus'] },

        // Index composite : notifications non lues triées par date
        // requête la plus fréquente côté frontend
        { fields: ['userId', 'readAt', 'createdAt'] },
      ],
    }
  );

  Notification.associate = (models) => {
    Notification.belongsTo(models.User, {
      foreignKey: {
        name:      'userId',
        allowNull: true,
      },
      as:       'user',
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });
  };

  return Notification;
};
