'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('seller_profiles', 'status', {
      type:         Sequelize.ENUM('pending', 'approved', 'rejected', 'suspended'),
      defaultValue: 'pending',
      allowNull:    false,
    });
  },

  async down(queryInterface, Sequelize) {
    // Les vendeurs suspendus sont remis à 'pending' avant le changement
    // pour éviter une erreur de contrainte
    await queryInterface.sequelize.query(`
      UPDATE seller_profiles
      SET \`status\` = 'pending'
      WHERE \`status\` = 'suspended'
    `);

    await queryInterface.changeColumn('seller_profiles', 'status', {
      type:         Sequelize.ENUM('pending', 'approved', 'rejected'),
      defaultValue: 'pending',
      allowNull:    false,
    });
  },
};