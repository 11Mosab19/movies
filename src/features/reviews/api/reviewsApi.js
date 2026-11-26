import api from '../../../services/axios.js';

function normalizeReviewList(payload) {
  const source = payload?.data ?? payload;
  if (Array.isArray(source)) return source;
  if (Array.isArray(source?.reviews)) return source.reviews;
  if (Array.isArray(source?.items)) return source.items;
  return [];
}

function normalizeReview(payload) {
  const source = payload?.data ?? payload;
  return source?.review ?? source;
}

export const reviewsApi = {
  async getMovieReviews(movieId, config = {}) {
    const { data } = await api.get(`/movies/${movieId}/reviews`, config);
    return normalizeReviewList(data);
  },

  async createReview(movieId, payload) {
    const { data } = await api.post(`/movies/${movieId}/reviews`, payload);
    return normalizeReview(data);
  },

  async updateReview(reviewId, payload) {
    const { data } = await api.patch(`/reviews/${reviewId}`, payload);
    return normalizeReview(data);
  },

  async deleteReview(reviewId) {
    await api.delete(`/reviews/${reviewId}`);
  },
};
