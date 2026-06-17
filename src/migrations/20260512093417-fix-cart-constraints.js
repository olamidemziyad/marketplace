'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  async up(queryInterface, Sequelize) {

    // MySQL utilise des backticks pour les noms de colonnes (pas de guillemets doubles)
    await queryInterface.sequelize.query(`
      UPDATE carts
      SET \`lastActivityAt\` = NOW()
      WHERE \`lastActivityAt\` IS NULL
    `);

    await queryInterface.changeColumn('carts', 'lastActivityAt', {
      type:         Sequelize.DATE,
      allowNull:    false,
      defaultValue: Sequelize.NOW,
    });

    await queryInterface.sequelize.query(`
      DELETE FROM carts
      WHERE \`userId\` NOT IN (SELECT id FROM users)
    `);

    await queryInterface.addConstraint('carts', {
      fields:     ['userId'],
      type:       'foreign key',
      name:       'carts_userId_fkey',
      references: { table: 'users', field: 'id' },
      onDelete:   'CASCADE',
      onUpdate:   'CASCADE',
    }).catch(() => {});

    await queryInterface.addIndex('carts', {
      fields: ['status', 'lastActivityAt'],
      name:   'carts_status_lastActivityAt_idx',
    }).catch(() => {});
  },


  async down(queryInterface, Sequelize) {

    await queryInterface.removeIndex('carts', 'carts_status_lastActivityAt_idx')
      .catch(() => {});

    await queryInterface.removeConstraint('carts', 'carts_userId_fkey')
      .catch(() => {});

    await queryInterface.changeColumn('carts', 'lastActivityAt', {
      type:         Sequelize.DATE,
      allowNull:    true,
      defaultValue: Sequelize.NOW,
    });
  },
};