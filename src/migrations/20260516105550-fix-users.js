'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  async up(queryInterface, Sequelize) {

    const tableDesc = await queryInterface.describeTable('users');

    // Sans cette colonne, Sequelize plante au démarrage avec paranoid: true
    if (!tableDesc.deletedAt) {
      await queryInterface.addColumn('users', 'deletedAt', {
        type:         Sequelize.DATE,
        allowNull:    true,
        defaultValue: null,
      });
    }

    if (!tableDesc.emailNotificationsEnabled) {
      await queryInterface.addColumn('users', 'emailNotificationsEnabled', {
        type:         Sequelize.BOOLEAN,
        allowNull:    false,
        defaultValue: true,
      });
    }

    if (!tableDesc.lastEmailSentAt) {
      await queryInterface.addColumn('users', 'lastEmailSentAt', {
        type:      Sequelize.DATE,
        allowNull: true,
      });
    }

    if (!tableDesc.isSuspended) {
      await queryInterface.addColumn('users', 'isSuspended', {
        type:         Sequelize.BOOLEAN,
        allowNull:    false,
        defaultValue: false,
      });
    }

    if (!tableDesc.loginAttempts) {
      await queryInterface.addColumn('users', 'loginAttempts', {
        type:         Sequelize.INTEGER,
        allowNull:    false,
        defaultValue: 0,
      });
    }

    if (!tableDesc.lockUntil) {
      await queryInterface.addColumn('users', 'lockUntil', {
        type:      Sequelize.DATE,
        allowNull: true,
      });
    }

    if (!tableDesc.twoFactorSecret) {
      await queryInterface.addColumn('users', 'twoFactorSecret', {
        type:      Sequelize.STRING,
        allowNull: true,
      });
    }

    if (!tableDesc.twoFactorEnabled) {
      await queryInterface.addColumn('users', 'twoFactorEnabled', {
        type:         Sequelize.BOOLEAN,
        allowNull:    false,
        defaultValue: false,
      });
    }


    // Index unique sur email — probablement déjà là mais on vérifie
    await queryInterface.addIndex('users', {
      unique: true,
      fields: ['email'],
      name:   'users_email_unique',
    }).catch(() => {});

    // Index sur role — filtre fréquent (admin, seller, buyer)
    await queryInterface.addIndex('users', {
      fields: ['role'],
      name:   'users_role_idx',
    }).catch(() => {});

    // Index sur isSuspended — vérification à chaque requête auth.middleware
    await queryInterface.addIndex('users', {
      fields: ['isSuspended'],
      name:   'users_isSuspended_idx',
    }).catch(() => {});

    // Index sur emailVerificationToken — utilisé par verifyEmail
    await queryInterface.addIndex('users', {
      fields: ['emailVerificationToken'],
      name:   'users_emailVerificationToken_idx',
    }).catch(() => {});

    // Index sur resetPasswordToken — utilisé par resetPassword
    await queryInterface.addIndex('users', {
      fields: ['resetPasswordToken'],
      name:   'users_resetPasswordToken_idx',
    }).catch(() => {});

    // Index sur deletedAt — requis pour les requêtes paranoid
    // MySQL filtre WHERE deletedAt IS NULL sur chaque requête
    await queryInterface.addIndex('users', {
      fields: ['deletedAt'],
      name:   'users_deletedAt_idx',
    }).catch(() => {});
  },


  async down(queryInterface, Sequelize) {

    await queryInterface.removeIndex('users', 'users_deletedAt_idx').catch(() => {});
    await queryInterface.removeIndex('users', 'users_resetPasswordToken_idx').catch(() => {});
    await queryInterface.removeIndex('users', 'users_emailVerificationToken_idx').catch(() => {});
    await queryInterface.removeIndex('users', 'users_isSuspended_idx').catch(() => {});
    await queryInterface.removeIndex('users', 'users_role_idx').catch(() => {});

    await queryInterface.removeColumn('users', 'twoFactorEnabled').catch(() => {});
    await queryInterface.removeColumn('users', 'twoFactorSecret').catch(() => {});
    await queryInterface.removeColumn('users', 'lockUntil').catch(() => {});
    await queryInterface.removeColumn('users', 'loginAttempts').catch(() => {});
    await queryInterface.removeColumn('users', 'isSuspended').catch(() => {});
    await queryInterface.removeColumn('users', 'lastEmailSentAt').catch(() => {});
    await queryInterface.removeColumn('users', 'emailNotificationsEnabled').catch(() => {});
    await queryInterface.removeColumn('users', 'deletedAt').catch(() => {});
  },
};