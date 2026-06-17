'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  async up(queryInterface, Sequelize) {

    // SECTION 1 — product_images

    // Requête "image principale d'un produit" exécutée à chaque liste produits
    await queryInterface.addIndex('product_images', {
      fields: ['productId', 'isPrimary'],
      name:   'product_images_productId_isPrimary_idx',
    }).catch(() => {});


    // SECTION 2 — product_variants

    await queryInterface.addIndex('product_variants', {
      fields: ['isActive'],
      name:   'product_variants_isActive_idx',
    }).catch(() => {});

    await queryInterface.addIndex('product_variants', {
      fields: ['productId', 'isActive'],
      name:   'product_variants_productId_isActive_idx',
    }).catch(() => {});

    // Empêche deux variants identiques pour le même produit
    await queryInterface.sequelize.query(`
      DELETE pv1 FROM product_variants pv1
      INNER JOIN product_variants pv2
        ON  pv1.productId   = pv2.productId
        AND pv1.optionName  = pv2.optionName
        AND pv1.optionValue = pv2.optionValue
        AND pv1.createdAt   > pv2.createdAt
    `);

    await queryInterface.addIndex('product_variants', {
      unique: true,
      fields: ['productId', 'optionName', 'optionValue'],
      name:   'product_variants_product_option_unique',
    }).catch(() => {});

    // MySQL gère les NULL dans les index uniques correctement
    // (plusieurs NULL autorisés dans une colonne unique)
    await queryInterface.addIndex('product_variants', {
      unique: true,
      fields: ['sku'],
      name:   'product_variants_sku_unique',
    }).catch(() => {});


    // SECTION 3 — notifications

    const notifDesc = await queryInterface.describeTable('notifications');

    await queryInterface.sequelize.query(`
      UPDATE notifications
      SET \`type\` = 'general'
      WHERE \`type\` NOT IN (
        'payment_success', 'payment_failed', 'new_order_paid', 'order_paid',
        'order_shipped', 'order_delivered', 'order_cancelled',
        'low_stock', 'account_verified', 'general'
      )
    `);

    await queryInterface.changeColumn('notifications', 'type', {
      type:      Sequelize.ENUM(
        'payment_success', 'payment_failed', 'new_order_paid', 'order_paid',
        'order_shipped', 'order_delivered', 'order_cancelled',
        'low_stock', 'account_verified', 'general'
      ),
      allowNull: false,
    });

    // Les notifications in_app n'ont pas d'email à envoyer → emailStatus null
    // Met à null les notifications in_app qui ont emailStatus = 'pending'
    // (elles n'ont jamais eu d'email à envoyer)
    await queryInterface.sequelize.query(`
      UPDATE notifications
      SET \`emailStatus\` = NULL
      WHERE \`channel\` = 'in_app'
      AND   \`emailStatus\` = 'pending'
    `);

    await queryInterface.changeColumn('notifications', 'emailStatus', {
      type:         Sequelize.ENUM('pending', 'sent', 'failed'),
      defaultValue: null,
      allowNull:    true,
    });


    // Index userId — base de toutes les requêtes notification
    await queryInterface.addIndex('notifications', {
      fields: ['userId'],
      name:   'notifications_userId_idx',
    }).catch(() => {});

    // Index composite (userId, readAt) — notifications non lues d'un user
    await queryInterface.addIndex('notifications', {
      fields: ['userId', 'readAt'],
      name:   'notifications_userId_readAt_idx',
    }).catch(() => {});

    // Index type — filtre par type de notification
    await queryInterface.addIndex('notifications', {
      fields: ['type'],
      name:   'notifications_type_idx',
    }).catch(() => {});

    // Index emailStatus — pour les retry jobs sur les emails failed
    await queryInterface.addIndex('notifications', {
      fields: ['emailStatus'],
      name:   'notifications_emailStatus_idx',
    }).catch(() => {});

    // Index composite (userId, readAt, createdAt) — requête frontend la plus fréquente
    await queryInterface.addIndex('notifications', {
      fields: ['userId', 'readAt', 'createdAt'],
      name:   'notifications_userId_readAt_createdAt_idx',
    }).catch(() => {});
  },


  async down(queryInterface, Sequelize) {

    await queryInterface.removeIndex('notifications', 'notifications_userId_readAt_createdAt_idx').catch(() => {});
    await queryInterface.removeIndex('notifications', 'notifications_emailStatus_idx').catch(() => {});
    await queryInterface.removeIndex('notifications', 'notifications_type_idx').catch(() => {});
    await queryInterface.removeIndex('notifications', 'notifications_userId_readAt_idx').catch(() => {});
    await queryInterface.removeIndex('notifications', 'notifications_userId_idx').catch(() => {});

    await queryInterface.changeColumn('notifications', 'emailStatus', {
      type:         Sequelize.ENUM('pending', 'sent', 'failed'),
      defaultValue: 'pending',
      allowNull:    false,
    });

    await queryInterface.changeColumn('notifications', 'type', {
      type:      Sequelize.STRING,
      allowNull: false,
    });

    await queryInterface.removeIndex('product_variants', 'product_variants_sku_unique').catch(() => {});
    await queryInterface.removeIndex('product_variants', 'product_variants_product_option_unique').catch(() => {});
    await queryInterface.removeIndex('product_variants', 'product_variants_productId_isActive_idx').catch(() => {});
    await queryInterface.removeIndex('product_variants', 'product_variants_isActive_idx').catch(() => {});

    await queryInterface.removeIndex('product_images', 'product_images_productId_isPrimary_idx').catch(() => {});
  },
};