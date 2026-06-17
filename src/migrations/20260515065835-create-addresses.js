'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      "SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'addresses'",
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );

    if (tableExists[0].count > 0) {
      return;
    }

    await queryInterface.createTable('addresses', {
      id: {
        type:         Sequelize.DataTypes.UUID,
        defaultValue: Sequelize.DataTypes.UUIDV4,
        primaryKey:   true,
        allowNull:    false,
      },

      userId: {
        type:       Sequelize.DataTypes.UUID,
        allowNull:  false,
        references: { model: 'users', key: 'id' },
        onDelete:   'CASCADE',
        onUpdate:   'CASCADE',
        field:      'userId',
      },

      label: {
        type:      Sequelize.DataTypes.STRING(50),
        allowNull: false,
      },

      fullName: {
        type:      Sequelize.DataTypes.STRING(100),
        allowNull: false,
        field:     'fullName',
      },

      phone: {
        type:      Sequelize.DataTypes.STRING(20),
        allowNull: false,
      },

      line1: {
        type:      Sequelize.DataTypes.STRING(255),
        allowNull: false,
      },

      line2: {
        type:      Sequelize.DataTypes.STRING(255),
        allowNull: true,
      },

      city: {
        type: Sequelize.DataTypes.ENUM(
          'Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Maroua',
          'Bamenda', 'Ngaoundéré', 'Bertoua', 'Ebolowa', 'Buea', 'Autre'
        ),
        allowNull: false,
      },

      landmark: {
        type:      Sequelize.DataTypes.STRING(255),
        allowNull: true,
        comment:   'Repère visuel pour le livreur',
      },

      deliveryMethod: {
        type:         Sequelize.DataTypes.ENUM('home_delivery', 'agency_pickup'),
        allowNull:    false,
        defaultValue: 'home_delivery',
        field:        'deliveryMethod',
      },

      region: {
        type:      Sequelize.DataTypes.STRING(100),
        allowNull: false,
      },

      country: {
        type:         Sequelize.DataTypes.STRING(50),
        allowNull:    false,
        defaultValue: 'Cameroun',
      },

      isDefault: {
        type:         Sequelize.DataTypes.BOOLEAN,
        allowNull:    false,
        defaultValue: false,
        field:        'isDefault',
      },

      deliveryInstructions: {
        type:      Sequelize.DataTypes.TEXT,
        allowNull: true,
        field:     'deliveryInstructions',
      },

      createdAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: false,
        field:     'createdAt',
      },

      updatedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: false,
        field:     'updatedAt',
      },

      deletedAt: {
        type:      Sequelize.DataTypes.DATE,
        allowNull: true,
        field:     'deletedAt',
      },
    });

    // Chaque addIndex vérifie l'existence avant création pour éviter les erreurs de re-run

    const addIndexIfNotExists = async (table, fields, options) => {
      const indexes = await queryInterface.sequelize.query(
        `SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME   = '${table}'
           AND INDEX_NAME   = '${options.name}'`,
        { type: queryInterface.sequelize.QueryTypes.SELECT }
      );
      if (indexes.length === 0) {
        await queryInterface.addIndex(table, fields, options);
      }
    };

    await addIndexIfNotExists('addresses', ['userId'],    { name: 'addresses_user_id' });
    await addIndexIfNotExists('addresses', ['isDefault'], { name: 'addresses_is_default' });
    await addIndexIfNotExists('addresses', ['city'],      { name: 'addresses_city' });
    await addIndexIfNotExists('addresses', ['deletedAt'], { name: 'addresses_deleted_at' });
  },

  async down(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      "SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'addresses'",
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );

    if (tableExists[0].count === 0) return;

    await queryInterface.dropTable('addresses');

    // Nettoyage des ENUMs MySQL
    await queryInterface.sequelize.query(
      "DROP TYPE IF EXISTS `enum_addresses_city`;"
    ).catch(() => {}); // MySQL ne supporte pas DROP TYPE — silencieux

    await queryInterface.sequelize.query(
      "DROP TYPE IF EXISTS `enum_addresses_deliveryMethod`;"
    ).catch(() => {});
  },
}