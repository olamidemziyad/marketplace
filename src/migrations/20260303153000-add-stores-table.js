'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    const hasTable = (name) => normalized.includes(name);

    if (hasTable('stores')) return;

    await queryInterface.createTable('stores', {
      id: {
        type: Sequelize.UUID,
        allowNull: false,
        primaryKey: true,
      },
      sellerId: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      slug: {
        type: Sequelize.STRING(140),
        allowNull: false,
        unique: true,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      logoUrl: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      bannerUrl: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
    });
  },

  async down(queryInterface) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (normalized.includes('stores')) {
      await queryInterface.dropTable('stores');
    }
  },
};
