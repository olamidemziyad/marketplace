'use strict';


const Joi                 = require('joi');
const { validateWithJoi } = require('./common');


const transactionsQuerySchema = Joi.object({
  page:  Joi.number().integer().min(1).optional().messages({
    'number.min': 'page doit être supérieur à 0',
  }),
  limit: Joi.number().integer().min(1).max(100).optional().messages({
    'number.min': 'limit doit être entre 1 et 100',
    'number.max': 'limit doit être entre 1 et 100',
  }),
});


module.exports = {
  validateTransactionsQuery: validateWithJoi({ query: transactionsQuerySchema }),
};