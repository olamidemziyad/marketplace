'use strict';

const constraintExists = async (queryInterface, tableName, constraintName) => {
  const [rows] = await queryInterface.sequelize.query(
    `
      SELECT CONSTRAINT_NAME
      FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = :tableName
        AND CONSTRAINT_NAME = :constraintName
      LIMIT 1
    `,
    {
      replacements: { tableName, constraintName },
    }
  );

  return Array.isArray(rows) && rows.length > 0;
};

module.exports = {
  async up(queryInterface, Sequelize) {
    if (await constraintExists(queryInterface, 'cart_items', 'cartitems_ibfk_3')) {
      await queryInterface.removeConstraint('cart_items', 'cartitems_ibfk_3');
    }
    
    // 2. Nettoyer les données invalides (optionnel)
    await queryInterface.sequelize.query(`
      DELETE FROM cart_items
      WHERE sellerId NOT IN (SELECT id FROM users)
    `);
    
    if (!(await constraintExists(queryInterface, 'cart_items', 'cartitems_seller_fk'))) {
      await queryInterface.addConstraint('cart_items', {
        fields: ['sellerId'],
        type: 'foreign key',
        name: 'cartitems_seller_fk',
        references: {
          table: 'users',
          field: 'id'
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      });
    }
  },

  async down(queryInterface, Sequelize) {
    if (await constraintExists(queryInterface, 'cart_items', 'cartitems_seller_fk')) {
      await queryInterface.removeConstraint('cart_items', 'cartitems_seller_fk');
    }
    
    if (!(await constraintExists(queryInterface, 'cart_items', 'cartitems_ibfk_3'))) {
      await queryInterface.addConstraint('cart_items', {
        fields: ['sellerId'],
        type: 'foreign key',
        name: 'cartitems_ibfk_3',
        references: {
          table: 'seller_profiles',
          field: 'id'
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      });
    }
  }
};
