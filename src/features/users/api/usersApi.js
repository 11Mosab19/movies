import api from '../../../services/axios.js';

function normalizeUser(payload) {
  const source = payload?.data ?? payload ?? {};
  return source.user ?? source;
}

export const usersApi = {
  async getProfile() {
    const { data } = await api.get('/users/profile');
    return normalizeUser(data);
  },

  async updateProfile(payload) {
    const { data } = await api.patch('/users/profile', payload);
    return normalizeUser(data);
  },

  async changePassword(payload) {
    const { data } = await api.patch('/users/password', payload);
    return data;
  },

  async getUserById(userId) {
    const { data } = await api.get(`/users/${userId}`);
    return normalizeUser(data);
  },
};
