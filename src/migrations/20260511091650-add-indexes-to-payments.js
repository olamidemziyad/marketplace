// migrations/XXXXXX-add-indexes-to-payments.js

'use strict';

module.exports = {
  up: async (queryInterface) => {
    const indexes = await queryInterface.showIndex('payments');

    const addIndexIfMissing = async (fields, options) => {
      const indexExists = indexes.some((index) => index.name === options.name);

      if (!indexExists) {
        await queryInterface.addIndex('payments', fields, options);
      }
    };

    await addIndexIfMissing(['userId'],    { name: 'payments_user_id' });
    await addIndexIfMissing(['orderId'],   { name: 'payments_order_id' });
    await addIndexIfMissing(['sessionId'], { name: 'payments_session_id' });
    await addIndexIfMissing(['status'],    { name: 'payments_status' });
    await addIndexIfMissing(['createdAt'], { name: 'payments_created_at' });
  },

  down: async (queryInterface) => {
    const indexes = await queryInterface.showIndex('payments');

    const removeIndexIfExists = async (indexName) => {
      if (indexes.some((index) => index.name === indexName)) {
        await queryInterface.removeIndex('payments', indexName);
      }
    };

    await removeIndexIfExists('payments_user_id');
    await removeIndexIfExists('payments_order_id');
    await removeIndexIfExists('payments_session_id');
    await removeIndexIfExists('payments_status');
    await removeIndexIfExists('payments_created_at');
  },
};
