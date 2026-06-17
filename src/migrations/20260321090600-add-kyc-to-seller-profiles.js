'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = 'seller_profiles';

    const tableDescription = await queryInterface.describeTable(table);

    const addIfMissing = async (colName, colDef) => {
      if (!tableDescription[colName]) {
        await queryInterface.addColumn(table, colName, colDef);
      }
    };

    await addIfMissing('cniNumber', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: "Numéro de Carte Nationale d'Identité ou Passeport"
    });

    await addIfMissing('cniDocumentUrl', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: "URL Cloudinary du scan de la pièce d'identité"
    });

    await addIfMissing('rccm', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: "Registre du Commerce et du Crédit Mobilier (optionnel)"
    });
  },

  async down(queryInterface) {
    const table = 'seller_profiles';

    await Promise.all([
      queryInterface.removeColumn(table, 'cniNumber').catch(() => {}),
      queryInterface.removeColumn(table, 'cniDocumentUrl').catch(() => {}),
      queryInterface.removeColumn(table, 'rccm').catch(() => {})
    ]);
  }
};
