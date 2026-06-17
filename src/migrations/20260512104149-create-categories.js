'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableName = 'categories';
    const tables = await queryInterface.showAllTables();
    const tableExists = tables.some((table) => {
      const name = typeof table === 'string' ? table : table.tableName;

      return name === tableName;
    });

    if (!tableExists) {
      await queryInterface.createTable(tableName, {
        id: {
          type: Sequelize.UUID,
          defaultValue: Sequelize.UUIDV4,
          primaryKey: true,
          allowNull: false,
        },

        name: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },

        slug: {
          type: Sequelize.STRING(120),
          allowNull: false,
        },

        description: {
          type: Sequelize.TEXT,
          allowNull: true,
        },

        parentId: {
          type: Sequelize.UUID,
          allowNull: true,
          references: null,
        },

        imageUrl: {
          type: Sequelize.STRING(512),
          allowNull: true,
        },

        metadata: {
          type: Sequelize.JSON,
          allowNull: true,
          defaultValue: {},
        },

        isActive: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },

        createdAt: {
          type: Sequelize.DATE,
          allowNull: false,
        },

        updatedAt: {
          type: Sequelize.DATE,
          allowNull: false,
        },

        deletedAt: {
          type: Sequelize.DATE,
          allowNull: true,
          defaultValue: null,
        },
      });
    }

    const indexes = await queryInterface.showIndex(tableName);
    const addIndexIfMissing = async (fields, options) => {
      const indexExists = indexes.some((index) => index.name === options.name);

      if (!indexExists) {
        await queryInterface.addIndex(tableName, fields, options);
      }
    };

    await addIndexIfMissing(['slug'], {
      unique: true,
      name: 'categories_slug_unique',
    });

    await addIndexIfMissing(['parentId'], {
      name: 'categories_parent_id',
    });

    await addIndexIfMissing(['isActive'], {
      name: 'categories_is_active',
    });

    await addIndexIfMissing(['deletedAt'], {
      name: 'categories_deleted_at',
    });

    const constraints = await queryInterface.showConstraint(tableName);

    if (!constraints.some((constraint) => constraint.constraintName === 'fk_categories_parent_id')) {
      await queryInterface.addConstraint(tableName, {
        fields: ['parentId'],
        type: 'foreign key',
        name: 'fk_categories_parent_id',
        references: {
          table: tableName,
          field: 'id',
        },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE',
      });
    }
  },

  async down(queryInterface) {
    const tableName = 'categories';
    const tables = await queryInterface.showAllTables();
    const tableExists = tables.some((table) => {
      const name = typeof table === 'string' ? table : table.tableName;

      return name === tableName;
    });

    if (!tableExists) {
      return;
    }

    const constraints = await queryInterface.showConstraint(tableName);

    if (constraints.some((constraint) => constraint.constraintName === 'fk_categories_parent_id')) {
      await queryInterface.removeConstraint(tableName, 'fk_categories_parent_id');
    }

    await queryInterface.dropTable(tableName);
  },
};
