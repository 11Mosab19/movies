import api from '../../../services/axios.js';
import { REVIEW_ENDPOINTS } from '../../../shared/utils/constants.js';
import {
  validateReviewRating,
  validateReviewText,
} from '../utils/reviewValidation.js';

export function mapMovieReview(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    id: item.id,
    user_id: item.user_id,
    user_name: item.user_name ?? '',
    rating: Number(item.rating ?? 0),
    review: item.review ?? '',
  };
}

export function isReviewOwner(review, currentUser) {
  const currentUserId = currentUser?.id;
  const reviewUserId = review?.user_id;
  if (
    currentUserId === null ||
    currentUserId === undefined ||
    currentUserId === '' ||
    reviewUserId === null ||
    reviewUserId === undefined ||
    reviewUserId === ''
  ) {
    return false;
  }
  return Number(reviewUserId) === Number(currentUserId);
}

export function mapDetailedReview(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    review_id: item.review_id,
    movie_id: item.movie_id,
    user_id: item.user_id,
    user_name: item.user_name ?? '',
    movie_title: item.movie_title ?? '',
    imdb_rating: item.imdb_rating ?? null,
    user_rating: Number(item.user_rating ?? 0),
    poster_url: item.poster_url ?? '',
    review: item.review ?? '',
    created_at: item.created_at ?? null,
    updated_at: item.updated_at ?? null,
  };
}

export function mapUserReview(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    review: item.review ?? '',
    rating: Number(item.rating ?? 0),
    movie_title: item.movie_title ?? '',
    poster_url: item.poster_url ?? '',
  };
}

export const reviewsApi = {
  async getMovieReviews(movieId, config = {}) {
    const { data } = await api.get(REVIEW_ENDPOINTS.byMovieId(movieId), config);
    if (!Array.isArray(data)) return [];
    return data.map(mapMovieReview).filter(Boolean);
  },

  async getReviewById(reviewId, config = {}) {
    const { data } = await api.get(
      REVIEW_ENDPOINTS.byReviewId(reviewId),
      config
    );
    return mapDetailedReview(data);
  },

  async getUserReviews(userId, config = {}) {
    const { data } = await api.get(REVIEW_ENDPOINTS.byUserId(userId), config);
    if (!Array.isArray(data)) return [];
    return data.map(mapUserReview).filter(Boolean);
  },

  async createReview(movieId, payload = {}) {
    const text = typeof payload.review === 'string' ? payload.review.trim() : '';
    const textError = validateReviewText(text);
    if (textError) {
      throw new Error(textError);
    }
    const ratingError = validateReviewRating(payload.rating);
    if (ratingError) {
      throw new Error(ratingError);
    }

    await api.post(REVIEW_ENDPOINTS.byMovieId(movieId), {
      rating: Number(payload.rating),
      review: text,
    });
  },

  async updateReview(reviewId, payload = {}) {
    const body = {};
    if (payload.review !== undefined) {
      const text =
        typeof payload.review === 'string' ? payload.review.trim() : '';
      const textError = validateReviewText(
        text,
        'Review text cannot be empty.'
      );
      if (textError) {
        throw new Error(textError);
      }
      body.review = text;
    }
    if (payload.rating !== undefined) {
      const ratingError = validateReviewRating(payload.rating);
      if (ratingError) {
        throw new Error(ratingError);
      }
      body.rating = Number(payload.rating);
    }
    if (Object.keys(body).length === 0) {
      throw new Error('Provide a rating or review update.');
    }
    await api.patch(REVIEW_ENDPOINTS.byReviewId(reviewId), body);
  },

  async deleteReview(reviewId) {
    await api.delete(REVIEW_ENDPOINTS.byReviewId(reviewId));
  },
};
