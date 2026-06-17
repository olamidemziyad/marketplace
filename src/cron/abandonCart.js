'use strict';


/**
 * cron/abandonCart.js
 * Passe les paniers inactifs en status 'abandoned'
 * et marque les CartItems isAvailable=false
 *
 * Usage dans app.js :
 *   const { startAbandonCartCron } = require('./cron/abandonCart');
 *   const cronJob = startAbandonCartCron();
 *   // Pour arrêter proprement (graceful shutdown) :
 *   cronJob.stop();
 */

const cron      = require('node-cron');
const { Op }    = require('sequelize');
const sequelize = require('../config/database');
const { Cart, CartItem } = require('../models');
const logger    = require('../utils/logger');

// Inactivité en heures avant de marquer 'abandoned'
const ABANDON_HOURS = parseInt(process.env.CART_ABANDON_HOURS, 10) || 24;


const runAbandonCartJob = async () => {
  try {
    const cutoff = new Date();
    cutoff.setHours(cutoff.getHours() - ABANDON_HOURS);

    // Trouver tous les paniers actifs inactifs depuis ABANDON_HOURS
    const abandonedCarts = await Cart.findAll({
      where: {
        status:         'active',
        lastActivityAt: { [Op.lt]: cutoff },
      },
      attributes: ['id', 'userId'],
    });

    if (abandonedCarts.length === 0) {
      logger.info('cron.abandon_cart.nothing_to_process');
      return;
    }

    const cartIds = abandonedCarts.map((c) => c.id);

    // Sans transaction, si Cart.update échoue après CartItem.update,
    // les items sont indisponibles mais le panier reste 'active' → état incohérent
    const transaction = await sequelize.transaction();

    try {
      // Marquer les items comme indisponibles
      await CartItem.update(
        { isAvailable: false },
        {
          where: { cartId: { [Op.in]: cartIds } },
          transaction,
        }
      );

      // Passer les paniers en abandoned
      await Cart.update(
        { status: 'abandoned' },
        {
          where: { id: { [Op.in]: cartIds } },
          transaction,
        }
      );

      await transaction.commit();

      logger.info('cron.abandon_cart.completed', {
        cartsAbandoned: abandonedCarts.length,
        cutoffHours:    ABANDON_HOURS,
      });

    } catch (updateError) {
      await transaction.rollback();
      throw updateError; // remonté au catch externe
    }

  } catch (error) {
    logger.error('cron.abandon_cart.failed', { error: error.message });
  }
};


/**
 * Démarre le cron job et retourne l'instance du job node-cron.
 * Le retour permet d'appeler job.stop() lors du graceful shutdown (server.js).
 *
 * Par défaut : toutes les heures ('0 * * * *')
 * Configurable via CART_ABANDON_CRON_SCHEDULE en .env
 *
 * @returns {cron.ScheduledTask}
 */
const startAbandonCartCron = () => {
  const schedule = process.env.CART_ABANDON_CRON_SCHEDULE || '0 * * * *';

  // Sans validation, une expression invalide lève une exception non catchée
  // dans cron.schedule() et fait crasher le process au démarrage
  if (!cron.validate(schedule)) {
    logger.error('cron.abandon_cart.invalid_schedule', {
      schedule,
      message: 'Expression cron invalide — fallback sur le schedule par défaut',
    });
    // Fallback sur le schedule par défaut plutôt que de crasher
    return startWithSchedule('0 * * * *');
  }

  return startWithSchedule(schedule);
};

const startWithSchedule = (schedule) => {
  const job = cron.schedule(schedule, async () => {
    logger.info('cron.abandon_cart.started', { schedule, abandonHours: ABANDON_HOURS });
    await runAbandonCartJob();
  });

  logger.info('cron.abandon_cart.registered', { schedule, abandonHours: ABANDON_HOURS });

  return job; // retourné pour permettre job.stop() dans server.js shutdown
};

module.exports = { startAbandonCartCron, runAbandonCartJob };