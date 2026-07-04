'use strict';

const apiResponse   = require('../utils/apiResponse');
const logger        = require('../utils/logger');
const reviewService = require('../services/review.service');

/**
 * GET /reviews/product/:productId
 */
const listProductReviews = async (req, res) => {
  try {
    const params = req.validatedParams || req.params;
    const query = req.validatedQuery || req.query;
    const data = await reviewService.listByProduct({
      productId:     params.productId,
      page:          query.page,
      limit:         query.limit,
      includeHidden: req.user?.role === 'admin' && query.includeHidden === true,
    });
    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('review.list.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

/**
 * GET /reviews/me
 */
const listMyReviews = async (req, res) => {
  try {
    const query = req.validatedQuery || req.query;
    const data = await reviewService.listByBuyer({
      buyerId: req.user.id,
      page:    query.page,
      limit:   query.limit,
    });

    return apiResponse.success(res, data);
  } catch (error) {
    logger.error('review.list.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

/**
 * POST /reviews  (upsert buyer)
 */
const upsertReview = async (req, res) => {
  try {
    const { review, created } = await reviewService.createOrUpdateReview({
      buyerId:   req.user.id,
      productId: req.body.productId,
      rating:    req.body.rating,
      comment:   req.body.comment,
    });

    return apiResponse.success(
      res,
      review,
      created ? 'Avis créé avec succès' : 'Avis mis à jour avec succès',
      created ? 201 : 200
    );
  } catch (error) {
    logger.error('review.upsert.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

/**
 * DELETE /reviews/:reviewId
 */
const deleteReview = async (req, res) => {
  try {
    const params = req.validatedParams || req.params;
    await reviewService.deleteReview({
      reviewId: params.reviewId,
      actorId:  req.user.id,
      role:     req.user.role,
    });
    return apiResponse.success(res, null, 'Avis supprimé avec succès');
  } catch (error) {
    logger.error('review.delete.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

/**
 * PATCH /reviews/:reviewId/moderate
 */
const moderateReview = async (req, res) => {
  try {
    const params = req.validatedParams || req.params;
    const { review } = await reviewService.moderateReview({
      reviewId:         params.reviewId,
      isVisible:        req.body.isVisible,
      moderationReason: req.body.moderationReason,
    });
    return apiResponse.success(res, review, 'Avis modéré avec succès');
  } catch (error) {
    logger.error('review.moderate.failed', { error: error.message });
    return apiResponse.error(res, error.message, error.statusCode || 500);
  }
};

module.exports = {
  listProductReviews,
  listMyReviews,
  upsertReview,
  deleteReview,
  moderateReview,
};
