'use strict';

// Chaque clé = statut actuel, valeur = statuts autorisés vers lesquels transitionner.

const allowedTransitions = {
  pending:    ['confirmed', 'cancelled', 'paid', 'processing'],
  paid:       ['processing', 'cancelled'],
  confirmed:  ['processing', 'cancelled'],
  processing: ['shipped'],
  shipped:    ['delivered'],
  delivered:  ['completed', 'disputed'],
                                            // un acheteur ne peut pas passer une
                                            // commande livrée directement en refunded
                                            // sans passer par disputed → admin résout.
  completed:  [],                         // remboursement après complétion → admin uniquement
  disputed:   ['cancelled'],
  cancelled:  [],
  refunded:   [],
};

// Liste explicite : évite les incohérences de données tout en donnant la flexibilité nécessaire.

const adminAllowedTransitions = {
  pending:    ['confirmed', 'cancelled', 'paid', 'processing', 'refunded'],
  paid:       ['processing', 'cancelled', 'refunded', 'confirmed'],
  confirmed:  ['processing', 'cancelled', 'refunded'],
  processing: ['shipped', 'cancelled', 'refunded'],
  shipped:    ['delivered', 'cancelled', 'refunded'],
  delivered:  ['completed', 'disputed', 'refunded'],
  completed:  ['refunded'],
  disputed:   ['refunded', 'cancelled', 'completed'],
  cancelled:  ['refunded'],     // cas remboursement post-annulation
  refunded:   [],               // état terminal : aucune transition possible
};


/**
 * Vérifie si une transition est valide pour un vendeur.
 * @param {string} from - Statut actuel
 * @param {string} to   - Statut cible
 * @returns {boolean}
 */
const canTransitionOrderStatus = (from, to) => {
  if (!from || !to) return false;
  return allowedTransitions[from]?.includes(to) ?? false;
};

/**
 * Vérifie si une transition est valide pour un admin.
 * @param {string} from - Statut actuel
 * @param {string} to   - Statut cible
 * @returns {boolean}
 */
const canAdminTransitionOrderStatus = (from, to) => {
  if (!from || !to) return false;
  return adminAllowedTransitions[from]?.includes(to) ?? false;
};

/**
 * Retourne les transitions autorisées depuis un statut donné
 * selon le rôle de l'utilisateur.
 * Utile pour exposer les actions disponibles dans les réponses API.
 *
 * @param {string}  currentStatus
 * @param {boolean} isAdmin
 * @returns {string[]}
 */
const getAllowedNextStatuses = (currentStatus, isAdmin = false) => {
  if (isAdmin) return adminAllowedTransitions[currentStatus] ?? [];
  return allowedTransitions[currentStatus] ?? [];
};


/** Statuts depuis lesquels aucune mutation n'est possible (hors remboursement admin). */
const TERMINAL_STATUSES = ['cancelled', 'refunded'];

const isTerminalStatus = (status) => TERMINAL_STATUSES.includes(status);


module.exports = {
  allowedTransitions,
  adminAllowedTransitions,
  canTransitionOrderStatus,
  canAdminTransitionOrderStatus,
  getAllowedNextStatuses,
  TERMINAL_STATUSES,
  isTerminalStatus,
};
