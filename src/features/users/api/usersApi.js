import api from '../../../services/axios.js';
import { USER_ENDPOINTS } from '../../../shared/utils/constants.js';

export function mapUserProfile(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const fullName = payload.full_name ?? '';
  return {
    full_name: fullName,
    name: fullName,
    total_reviews: Number(payload.total_reviews ?? 0),
    reviews: Array.isArray(payload.reviews)
      ? payload.reviews.map((item) => ({
          id: item.id,
          rating: Number(item.rating ?? 0),
          review: item.review ?? '',
          movie_url: item.movie_url ?? '',
          movie_name: item.movie_name ?? '',
          ...(item.movie_id !== undefined ? { movie_id: item.movie_id } : {}),
          ...(item.created_at !== undefined
            ? { created_at: item.created_at }
            : {}),
          ...(item.updated_at !== undefined
            ? { updated_at: item.updated_at }
            : {}),
        }))
      : [],
  };
}

function buildUserUpdatePayload(payload = {}) {
  const body = {};

  const fullName = payload.full_name ?? payload.name;
  if (typeof fullName === 'string' && fullName.trim()) {
    body.full_name = fullName.trim();
  }

  if (typeof payload.email === 'string' && payload.email.trim()) {
    body.email = payload.email.trim();
  }

  const oldPassword = payload.old_password ?? payload.currentPassword;
  if (typeof oldPassword === 'string' && oldPassword.length > 0) {
    body.old_password = oldPassword;
  }

  const newPassword = payload.new_password ?? payload.newPassword;
  if (typeof newPassword === 'string' && newPassword.length > 0) {
    body.new_password = newPassword;
  }

  return body;
}

export const usersApi = {
  async getProfile(config = {}) {
    const { data } = await api.get(USER_ENDPOINTS.ME, config);
    return mapUserProfile(data);
  },

  async updateProfile(payload) {
    const body = buildUserUpdatePayload(payload);
    await api.patch(USER_ENDPOINTS.ME, body);
  },

  async changePassword(payload) {
    const body = buildUserUpdatePayload(payload);
    await api.patch(USER_ENDPOINTS.ME, body);
  },

  async deleteAccount(password) {
    await api.delete(USER_ENDPOINTS.ME, {
      data: { password },
    });
  },

  async getUserById(userId, config = {}) {
    const { data } = await api.get(USER_ENDPOINTS.byId(userId), config);
    return mapUserProfile(data);
  },
};
