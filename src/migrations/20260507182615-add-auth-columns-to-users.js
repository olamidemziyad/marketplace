'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('users');
    const indexes = await queryInterface.showIndex('users');

    const addColumnIfMissing = async (columnName, options) => {
      if (!table[columnName]) {
        await queryInterface.addColumn('users', columnName, options);
      }
    };

    const addIndexIfMissing = async (fields, options) => {
      const indexExists = indexes.some((index) => index.name === options.name);

      if (!indexExists) {
        await queryInterface.addIndex('users', fields, options);
      }
    };

    await addColumnIfMissing('emailVerificationToken', {
      type: Sequelize.STRING,
      allowNull: true,
      after: 'emailVerifiedAt',
    });

    await addColumnIfMissing('refreshToken', {
      type: Sequelize.TEXT,
      allowNull: true,
      after: 'emailVerificationToken',
    });

    await addColumnIfMissing('isSuspended', {
      type: Sequelize.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      after: 'refreshToken',
    });

    await addColumnIfMissing('resetPasswordToken', {
      type: Sequelize.STRING,
      allowNull: true,
      after: 'isSuspended',
    });

    await addColumnIfMissing('resetPasswordExpires', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'resetPasswordToken',
    });

    await addColumnIfMissing('twoFactorSecret', {
      type: Sequelize.STRING,
      allowNull: true,
      after: 'resetPasswordExpires',
    });

    await addColumnIfMissing('twoFactorEnabled', {
      type: Sequelize.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      after: 'twoFactorSecret',
    });

    await addColumnIfMissing('loginAttempts', {
      type: Sequelize.INTEGER,
      defaultValue: 0,
      allowNull: false,
      after: 'twoFactorEnabled',
    });

    await addColumnIfMissing('lockUntil', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'loginAttempts',
    });

    await addIndexIfMissing(['isSuspended'], {
      name: 'users_is_suspended',
    });

    await addIndexIfMissing(['emailVerificationToken'], {
      name: 'users_email_verification_token',
    });

    await addIndexIfMissing(['resetPasswordToken'], {
      name: 'users_reset_password_token',
    });
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('users');
    const indexes = await queryInterface.showIndex('users');

    const removeIndexIfExists = async (indexName) => {
      if (indexes.some((index) => index.name === indexName)) {
        await queryInterface.removeIndex('users', indexName);
      }
    };

    const removeColumnIfExists = async (columnName) => {
      if (table[columnName]) {
        await queryInterface.removeColumn('users', columnName);
      }
    };

    // Supprimer les index d'abord
    await removeIndexIfExists('users_is_suspended');
    await removeIndexIfExists('users_email_verification_token');
    await removeIndexIfExists('users_reset_password_token');

    // Supprimer les colonnes
    await removeColumnIfExists('emailVerificationToken');
    await removeColumnIfExists('refreshToken');
    await removeColumnIfExists('isSuspended');
    await removeColumnIfExists('resetPasswordToken');
    await removeColumnIfExists('resetPasswordExpires');
    await removeColumnIfExists('twoFactorSecret');
    await removeColumnIfExists('twoFactorEnabled');
    await removeColumnIfExists('loginAttempts');
    await removeColumnIfExists('lockUntil');
  },
};
