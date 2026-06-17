'use strict';

const getForeignKeyName = async (queryInterface, tableName, columnName) => {
  const [rows] = await queryInterface.sequelize.query(
    `
      SELECT CONSTRAINT_NAME AS constraintName
      FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = :tableName
        AND COLUMN_NAME = :columnName
        AND REFERENCED_TABLE_NAME IS NOT NULL
      LIMIT 1
    `,
    {
      replacements: { tableName, columnName },
    }
  );

  return rows[0]?.constraintName || null;
};

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (!normalized.includes('deliveries')) return;

    const fkName = await getForeignKeyName(queryInterface, 'deliveries', 'orderId');
    if (fkName) {
      await queryInterface.removeConstraint('deliveries', fkName);
    }

    await queryInterface.addConstraint('deliveries', {
      fields: ['orderId'],
      type: 'foreign key',
      name: 'fk_deliveries_order_id',
      references: {
        table: 'orders',
        field: 'id',
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });

    await queryInterface.changeColumn('deliveries', 'orderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    const existingTables = await queryInterface.showAllTables();
    const normalized = existingTables.map((table) =>
      typeof table === 'string' ? table : table.tableName
    );
    if (!normalized.includes('deliveries')) return;

    const fkName = await getForeignKeyName(queryInterface, 'deliveries', 'orderId');
    if (fkName) {
      await queryInterface.removeConstraint('deliveries', fkName);
    }

    await queryInterface.addConstraint('deliveries', {
      fields: ['orderId'],
      type: 'foreign key',
      name: 'fk_deliveries_order_id',
      references: {
        table: 'orders',
        field: 'id',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    await queryInterface.changeColumn('deliveries', 'orderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });
  },
};
