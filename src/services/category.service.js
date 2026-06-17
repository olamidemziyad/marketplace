'use strict';


const { Category, Product, sequelize } = require('../models');
const { Op }                           = require('sequelize');
const logger                           = require('../utils/logger');
const createError                      = require('../utils/createError');
const { getPagination, formatPage }    = require('../utils/pagination');


const CATEGORY_DETAIL_INCLUDE = [
  {
    model:      Category,
    as:         'subcategories',
    attributes: ['id', 'name', 'slug', 'imageUrl', 'isActive'],
  },
  {
    model:      Category,
    as:         'parent',
    attributes: ['id', 'name', 'slug'],
  },
];


async function isDescendant(categoryId, potentialDescendantId, transaction) {
  let currentId = potentialDescendantId;
  const visited = new Set();

  while (currentId) {
    if (currentId === categoryId) return true;
    if (visited.has(currentId))   break;
    visited.add(currentId);

    // eslint-disable-next-line no-await-in-loop
    const current = await Category.findByPk(currentId, {
      attributes: ['id', 'parentId'],
      transaction,
    });

    if (!current) break;
    currentId = current.parentId;
  }

  return false;
}


const getAllCategories = async (filters = {}) => {
  const {
    page,
    limit,
    search,
    isActive,
    parentId,
    includeSubcategories = 'true',
  } = filters;

  const { page: safePage, limit: safeLimit, offset } = getPagination({ page, limit }, 20);

  const whereClause = {};

  if (search)            whereClause.name     = { [Op.like]: `%${search}%` };
  if (isActive !== undefined) whereClause.isActive = isActive === 'true' || isActive === true;
  if (parentId !== undefined) whereClause.parentId = parentId === 'null' ? null : parentId;

  const include = [{ model: Category, as: 'parent', attributes: ['id', 'name', 'slug'] }];

  if (includeSubcategories === 'true' || includeSubcategories === true) {
    include.push({
      model:      Category,
      as:         'subcategories',
      attributes: ['id', 'name', 'slug', 'imageUrl', 'isActive'],
    });
  }

  const result = await Category.findAndCountAll({
    where:    whereClause,
    include,
    limit:    safeLimit,
    offset,
    order:    [['createdAt', 'DESC']],
    distinct: true,
  });

  return formatPage(result, safePage, safeLimit);
};


const getCategoryTree = async () =>
  Category.findAll({
    where:   { parentId: null, isActive: true },
    include: [
      {
        model:    Category,
        as:       'subcategories',
        where:    { isActive: true },
        required: false,
        include:  [
          {
            model:    Category,
            as:       'subcategories',
            where:    { isActive: true },
            required: false,
          },
        ],
      },
    ],
    order: [['name', 'ASC']],
  });


const getCategoryById = async (id) => {
  const category = await Category.findByPk(id, { include: CATEGORY_DETAIL_INCLUDE });

  if (!category) throw createError('Catégorie introuvable', 404, 'CATEGORY_NOT_FOUND');

  const productCount = await Product.count({ where: { categoryId: id } });
  return { ...category.toJSON(), productCount };
};


const getCategoryBySlug = async (slug) => {
  const category = await Category.findOne({
    where:   { slug },
    include: [
      {
        model:    Category,
        as:       'subcategories',
        where:    { isActive: true },
        required: false,
      },
      {
        model:      Category,
        as:         'parent',
        attributes: ['id', 'name', 'slug'],
      },
    ],
  });

  if (!category) throw createError('Catégorie introuvable', 404, 'CATEGORY_NOT_FOUND');

  const productCount = await Product.count({ where: { categoryId: category.id } });
  return { ...category.toJSON(), productCount };
};


const createCategory = async (data) => {
  const { name, slug, description, parentId, imageUrl, metadata, isActive } = data;
  const transaction = await sequelize.transaction();

  try {
    if (parentId) {
      const parentCategory = await Category.findByPk(parentId, { transaction });
      if (!parentCategory) throw createError('Catégorie parente introuvable', 404, 'PARENT_CATEGORY_NOT_FOUND');
    }

    const category = await Category.create(
      {
        name,
        slug,
        description,
        parentId,
        imageUrl,
        metadata: metadata || {},
        isActive: isActive !== undefined ? isActive : true,
      },
      { transaction }
    );

    await transaction.commit();
    return category;
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};


const updateCategory = async (id, data) => {
  const { name, slug, description, parentId, imageUrl, metadata, isActive } = data;
  const transaction = await sequelize.transaction();

  try {
    const category = await Category.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!category) throw createError('Catégorie introuvable', 404, 'CATEGORY_NOT_FOUND');

    if (slug && slug !== category.slug) {
      const existing = await Category.findOne({
        where: { slug, id: { [Op.ne]: id } },
        transaction,
      });
      if (existing) throw createError('Un slug identique existe déjà', 409, 'SLUG_CONFLICT');
    }

    if (parentId !== undefined && parentId !== category.parentId) {
      if (parentId === id) {
        throw createError('Une catégorie ne peut pas être son propre parent', 400, 'SELF_PARENT');
      }

      if (parentId !== null) {
        const parentCategory = await Category.findByPk(parentId, { transaction });
        if (!parentCategory) throw createError('Catégorie parente introuvable', 404, 'PARENT_CATEGORY_NOT_FOUND');

        const cycleDetected = await isDescendant(id, parentId, transaction);
        if (cycleDetected) {
          throw createError(
            'Boucle cyclique interdite : le nouveau parent est un descendant de cette catégorie',
            400,
            'CYCLIC_PARENT'
          );
        }
      }
    }

    const allowedUpdates = {};
    if (name        !== undefined) allowedUpdates.name        = name;
    if (slug        !== undefined) allowedUpdates.slug        = slug;
    if (description !== undefined) allowedUpdates.description = description;
    if (parentId    !== undefined) allowedUpdates.parentId    = parentId;
    if (imageUrl    !== undefined) allowedUpdates.imageUrl    = imageUrl;
    if (metadata    !== undefined) allowedUpdates.metadata    = metadata;
    if (isActive    !== undefined) allowedUpdates.isActive    = isActive;

    await category.update(allowedUpdates, { transaction });
    await transaction.commit();
    return category;
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};


const deleteCategory = async (id) => {
  const transaction = await sequelize.transaction();

  try {
    const category = await Category.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!category) throw createError('Catégorie introuvable', 404, 'CATEGORY_NOT_FOUND');

    const productCount = await Product.count({ where: { categoryId: id }, transaction });
    if (productCount > 0) {
      throw createError(
        `Impossible de supprimer : ${productCount} produit(s) lié(s)`,
        400,
        'CATEGORY_HAS_PRODUCTS'
      );
    }

    const subcategoryCount = await Category.count({ where: { parentId: id }, transaction });
    if (subcategoryCount > 0) {
      throw createError(
        `Impossible de supprimer : ${subcategoryCount} sous-catégorie(s) liée(s)`,
        400,
        'CATEGORY_HAS_SUBCATEGORIES'
      );
    }

    await category.destroy({ transaction });
    await transaction.commit();
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};


module.exports = {
  getAllCategories,
  getCategoryTree,
  getCategoryById,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
};