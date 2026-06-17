'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableName = 'payments';
    const table = await queryInterface.describeTable(tableName);

    const addIfMissing = async (columnName, definition) => {
      if (!table[columnName]) {
        await queryInterface.addColumn(tableName, columnName, definition);
      }
    };

    await addIfMissing('sessionId', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    await addIfMissing('phoneNumber', {
      type: Sequelize.STRING(30),
      allowNull: true,
    });

    await addIfMissing('metadata', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await addIfMissing('failureReason', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await addIfMissing('verifiedAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await addIfMissing('processedAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await addIfMissing('webhookPayload', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await addIfMissing('ipAddress', {
      type: Sequelize.STRING(45),
      allowNull: true,
    });

    await addIfMissing('userAgent', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    const tableName = 'payments';
    const table = await queryInterface.describeTable(tableName);

    const removeIfExists = async (columnName) => {
      if (table[columnName]) {
        await queryInterface.removeColumn(tableName, columnName);
      }
    };

    await removeIfExists('userAgent');
    await removeIfExists('ipAddress');
    await removeIfExists('webhookPayload');
    await removeIfExists('processedAt');
    await removeIfExists('verifiedAt');
    await removeIfExists('failureReason');
    await removeIfExists('metadata');
    await removeIfExists('phoneNumber');
    await removeIfExists('sessionId');
  },
};
