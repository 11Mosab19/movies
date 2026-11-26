import api from '../../../services/axios.js';

function normalizeAuthResponse(payload) {
  const source = payload?.data ?? payload ?? {};
  return {
    user: source.user ?? source.profile ?? null,
    token: source.token ?? source.accessToken ?? source.jwt ?? null,
  };
}

export const authApi = {
  async login(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    return normalizeAuthResponse(data);
  },

  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return normalizeAuthResponse(data);
  },

  async getCurrentUser() {
    const { data } = await api.get('/auth/me');
    const source = data?.data ?? data ?? {};
    return source.user ?? source;
  },

  async logout() {
    await api.post('/auth/logout');
  },
};
