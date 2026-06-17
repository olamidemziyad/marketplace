'use strict';


const Joi             = require('joi');
const { validateWithJoi } = require('./common');


const searchProductsSchema = Joi.object({
  q: Joi.string().max(200).allow('', null).optional().messages({
    'string.max': 'La recherche ne peut pas dépasser 200 caractères',
  }),
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'page doit être un nombre entier',
    'number.min':  'page doit être au moins 1',
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.base': 'limit doit être un nombre entier',
    'number.min':  'limit doit être au moins 1',
    'number.max':  'limit ne peut pas dépasser 100',
  }),
  sortBy: Joi.string()
    .valid('createdAt', 'price', 'title')
    .default('createdAt')
    .messages({ 'any.only': 'sortBy doit être createdAt, price ou title' }),
  sortOrder: Joi.string()
    .valid('ASC', 'DESC')
    .default('DESC')
    .messages({ 'any.only': 'sortOrder doit être ASC ou DESC' }),
  categoryId: Joi.string().uuid({ version: 'uuidv4' }).optional().messages({
    'string.guid': 'categoryId doit être un UUID valide',
  }),
  sellerId: Joi.string().uuid({ version: 'uuidv4' }).optional().messages({
    'string.guid': 'sellerId doit être un UUID valide',
  }),
  minPrice: Joi.number().min(0).optional().messages({
    'number.base': 'minPrice doit être un nombre',
    'number.min':  'minPrice ne peut pas être négatif',
  }),
  maxPrice: Joi.number().min(0).optional().messages({
    'number.base': 'maxPrice doit être un nombre',
    'number.min':  'maxPrice ne peut pas être négatif',
  }),
  inStock:     Joi.boolean().optional(),
  optionName:  Joi.string().max(100).optional().messages({
    'string.max': 'optionName ne peut pas dépasser 100 caractères',
  }),
  optionValue: Joi.string().max(100).optional().messages({
    'string.max': 'optionValue ne peut pas dépasser 100 caractères',
  }),
})
  .custom((value, helpers) => {
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      return helpers.message('minPrice ne peut pas être supérieur à maxPrice');
    }
    return value;
  });



const searchSuggestionsSchema = Joi.object({
  q: Joi.string().min(2).max(200).required().messages({
    'string.min':   'q doit contenir au moins 2 caractères',
    'string.max':   'q ne peut pas dépasser 200 caractères',
    'any.required': 'q est obligatoire',
  }),
  limit: Joi.number().integer().min(1).max(20).default(8).messages({
    'number.base': 'limit doit être un nombre entier',
    'number.min':  'limit doit être au moins 1',
    'number.max':  'limit ne peut pas dépasser 20',
  }),
});



module.exports = {
  searchProductsValidation:    validateWithJoi({ query: searchProductsSchema }),
  searchSuggestionsValidation: validateWithJoi({ query: searchSuggestionsSchema }),
}; 