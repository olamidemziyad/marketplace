'use strict';


const categoryService = require('../services/category.service');
const apiResponse     = require('../utils/apiResponse');
const logger          = require('../utils/logger');


/**
 * Seuls les codes 400/404/409 (erreurs métier contrôlées via createError)
 * sont propagés au client. Tout le reste → 500 avec message générique.
 */
const resolveStatus = (error) => {
  const allowed = [400, 404, 409];
  return allowed.includes(error.statusCode) ? error.statusCode : 500;
};

const resolveMessage = (error) => {
  const status = resolveStatus(error);
  return status < 500 ? error.message : 'Erreur serveur interne';
};


const createCategory = async (req, res) => {
  try {
    const { name, slug, description, parentId, imageUrl, metadata, isActive } = req.body;

    const category = await categoryService.createCategory({
      name, slug, description, parentId, imageUrl, metadata, isActive,
    });

    return apiResponse.created(res, category, 'Catégorie créée avec succès');
  } catch (error) {
    logger.error('category.create.failed', { error: error.message });
    return apiResponse.error(
      res,
      resolveMessage(error),
      resolveStatus(error),
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
};


const getAllCategories = async (req, res) => {
  try {
    const result = await categoryService.getAllCategories(req.validatedQuery || {});

    const { items, ...pagination } = result;
    return apiResponse.paginated(res, items, pagination, 'Catégories récupérées avec succès');
  } catch (error) {
    logger.error('category.get_all.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur interne', 500);
  }
};


const getCategoryTree = async (_req, res) => {
  try {
    const categories = await categoryService.getCategoryTree();
    return apiResponse.success(res, categories, 'Arbre des catégories récupéré avec succès');
  } catch (error) {
    logger.error('category.get_tree.failed', { error: error.message });
    return apiResponse.error(res, 'Erreur serveur interne', 500);
  }
};


const getCategoryById = async (req, res) => {
  try {
    const { id }     = req.validatedParams || {};
    const category   = await categoryService.getCategoryById(id);
    return apiResponse.success(res, category, 'Catégorie récupérée avec succès');
  } catch (error) {
    logger.error('category.get_by_id.failed', { error: error.message });
    return apiResponse.error(
      res,
      resolveMessage(error),
      resolveStatus(error),
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
};


const getCategoryBySlug = async (req, res) => {
  try {
    const { slug }   = req.validatedParams || {};
    const category   = await categoryService.getCategoryBySlug(slug);
    return apiResponse.success(res, category, 'Catégorie récupérée avec succès');
  } catch (error) {
    logger.error('category.get_by_slug.failed', { error: error.message });
    return apiResponse.error(
      res,
      resolveMessage(error),
      resolveStatus(error),
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
};


const updateCategory = async (req, res) => {
  try {
    const { id }     = req.validatedParams || {};
    const { name, slug, description, parentId, imageUrl, metadata, isActive } = req.body;

    const category   = await categoryService.updateCategory(id, {
      name, slug, description, parentId, imageUrl, metadata, isActive,
    });

    return apiResponse.success(res, category, 'Catégorie mise à jour avec succès');
  } catch (error) {
    logger.error('category.update.failed', { error: error.message });
    return apiResponse.error(
      res,
      resolveMessage(error),
      resolveStatus(error),
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
};


const deleteCategory = async (req, res) => {
  try {
    const { id } = req.validatedParams || {};
    await categoryService.deleteCategory(id);
    return apiResponse.success(res, null, 'Catégorie supprimée avec succès');
  } catch (error) {
    logger.error('category.delete.failed', { error: error.message });
    return apiResponse.error(
      res,
      resolveMessage(error),
      resolveStatus(error),
      error.errorCode ? { errorCode: error.errorCode } : null
    );
  }
};


module.exports = {
  createCategory,
  getAllCategories,
  getCategoryTree,
  getCategoryById,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
};