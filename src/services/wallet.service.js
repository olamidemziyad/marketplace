'use strict';


const { Wallet, WalletTransaction, sequelize } = require('../models');
const createError                               = require('../utils/createError');
const logger                                    = require('../utils/logger');
const { WALLET_TRANSACTION_TYPE }               = require('../utils/constants');

const toNumber = (value) => Number(value || 0);


const getOrCreateSellerWallet = async (sellerId, transaction) => {
  let wallet = await Wallet.findOne({
    where:       { sellerId },
    lock:        transaction.LOCK.UPDATE,
    transaction,
  });

  if (!wallet) {
    wallet = await Wallet.create(
      { sellerId, balance: 0, currency: 'XAF', status: 'active' },
      { transaction }
    );
  }

  return wallet;
};


const applyWalletTransaction = async ({
  sellerId,
  type,
  category,
  amount,
  reference,
  orderId  = null,
  payoutId = null,
  metadata = null,
}) => {
  if (!sellerId) throw createError('sellerId requis', 400, 'WALLET_MISSING_SELLER');

  if (!['credit', 'debit'].includes(type))
    throw createError(`Type de transaction invalide : ${type}`, 400, 'WALLET_INVALID_TYPE');

  if (!Object.values(WALLET_TRANSACTION_TYPE).includes(category))
    throw createError(`Catégorie invalide : ${category}`, 400, 'WALLET_INVALID_CATEGORY');

  const delta = toNumber(amount);
  if (!Number.isFinite(delta) || delta <= 0)
    throw createError('Le montant doit être un entier strictement positif', 400, 'WALLET_INVALID_AMOUNT');

  if (!reference || typeof reference !== 'string' || !reference.trim())
    throw createError('La référence est requise', 400, 'WALLET_MISSING_REFERENCE');

  // Idempotence hors transaction (lecture rapide)
  try {
    const existing = await WalletTransaction.findOne({ where: { reference } });
    if (existing) return { transaction: existing, duplicate: true };
  } catch (error) {
    logger.error('wallet.apply_transaction.idempotence_check.failed', {
      reference,
      error: error.message,
    });
    throw createError("Erreur lors de la vérification d'idempotence", 500, 'WALLET_IDEMPOTENCE_ERROR');
  }

  const t = await sequelize.transaction();

  try {
    const wallet = await getOrCreateSellerWallet(sellerId, t);

    if (wallet.status === 'frozen') {
      await t.rollback();
      throw createError('Ce wallet est gelé et ne peut pas être modifié', 403, 'WALLET_FROZEN');
    }

    const before = toNumber(wallet.balance);
    const after  = type === 'credit' ? before + delta : before - delta;

    if (type === 'debit' && after < 0) {
      await t.rollback();
      throw createError(
        `Solde insuffisant : disponible ${before} XAF, demandé ${delta} XAF`,
        422,
        'WALLET_INSUFFICIENT_BALANCE'
      );
    }

    const tx = await WalletTransaction.create(
      {
        walletId:      wallet.id,
        sellerId,
        type,
        category,
        amount:        Math.round(delta),
        balanceBefore: Math.round(before),
        balanceAfter:  Math.round(after),
        reference,
        orderId,
        payoutId,
        metadata,
      },
      { transaction: t }
    );

    await wallet.update({ balance: Math.round(after) }, { transaction: t });
    await t.commit();

    return { transaction: tx, wallet, duplicate: false };
  } catch (error) {
    if (t && !t.finished) {
      await t.rollback().catch((rbErr) =>
        logger.error('wallet.apply_transaction.rollback.failed', { error: rbErr.message })
      );
    }
    logger.error('wallet.apply_transaction.failed', {
      sellerId, type, category, reference, error: error.message,
    });
    if (error.statusCode) throw error;
    throw createError("Erreur lors de l'application de la transaction wallet", 500, 'WALLET_TRANSACTION_ERROR');
  }
};


const getWalletSummary = async (sellerId) => {
  if (!sellerId) throw createError('sellerId requis', 400, 'WALLET_MISSING_SELLER');

  try {
    const t = await sequelize.transaction();

    try {
      const wallet = await getOrCreateSellerWallet(sellerId, t);
      await t.commit();

      const recentTransactions = await WalletTransaction.findAll({
        where: { sellerId },
        order: [['createdAt', 'DESC']],
        limit: 50,
      });

      return { wallet, transactions: recentTransactions };
    } catch (error) {
      await t.rollback().catch((rbErr) =>
        logger.error('wallet.get_summary.rollback.failed', { error: rbErr.message })
      );
      throw error;
    }
  } catch (error) {
    logger.error('wallet.get_summary.failed', { sellerId, error: error.message });
    if (error.statusCode) throw error;
    throw createError('Erreur lors de la récupération du wallet', 500, 'WALLET_SUMMARY_ERROR');
  }
};


const getTransactionHistory = async (sellerId, { page = 1, limit = 20 } = {}) => {
  if (!sellerId) throw createError('sellerId requis', 400, 'WALLET_MISSING_SELLER');

  const safePage  = Math.max(1, parseInt(page,  10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset    = (safePage - 1) * safeLimit;

  try {
    const { count, rows } = await WalletTransaction.findAndCountAll({
      where:  { sellerId },
      order:  [['createdAt', 'DESC']],
      limit:  safeLimit,
      offset,
    });

    return {
      transactions: rows,
      pagination: {
        totalItems: count,
        page:       safePage,
        limit:      safeLimit,
        totalPages: Math.ceil(count / safeLimit),
      },
    };
  } catch (error) {
    logger.error('wallet.get_transaction_history.failed', { sellerId, error: error.message });
    throw createError("Erreur lors de la récupération des transactions", 500, 'WALLET_HISTORY_ERROR');
  }
};


module.exports = {
  getOrCreateSellerWallet,
  applyWalletTransaction,
  getWalletSummary,
  getTransactionHistory,
};