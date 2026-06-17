'use strict';

const getForeignKeyName = async (queryInterface, tableName, columnName, referencedTable) => {
  const [rows] = await queryInterface.sequelize.query(
    `
      SELECT CONSTRAINT_NAME AS constraintName
      FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = :tableName
        AND COLUMN_NAME = :columnName
        AND REFERENCED_TABLE_NAME = :referencedTable
      LIMIT 1
    `,
    {
      replacements: { tableName, columnName, referencedTable },
    }
  );

  return rows[0]?.constraintName || null;
};

const tableExists = async (queryInterface, tableName) => {
  const existingTables = await queryInterface.showAllTables();
  return existingTables
    .map((table) => (typeof table === 'string' ? table : table.tableName))
    .includes(tableName);
};

module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, 'returns'))) return;

    const fkName = await getForeignKeyName(queryInterface, 'returns', 'orderId', 'orders');
    if (fkName) {
      await queryInterface.removeConstraint('returns', fkName);
    }

    await queryInterface.addConstraint('returns', {
      fields: ['orderId'],
      type: 'foreign key',
      name: 'fk_returns_order_id',
      references: {
        table: 'orders',
        field: 'id',
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    await queryInterface.changeColumn('returns', 'orderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, 'returns'))) return;

    const fkName = await getForeignKeyName(queryInterface, 'returns', 'orderId', 'orders');
    if (fkName) {
      await queryInterface.removeConstraint('returns', fkName);
    }

    await queryInterface.addConstraint('returns', {
      fields: ['orderId'],
      type: 'foreign key',
      name: 'fk_returns_order_id',
      references: {
        table: 'orders',
        field: 'id',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    await queryInterface.changeColumn('returns', 'orderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });
  },
};
