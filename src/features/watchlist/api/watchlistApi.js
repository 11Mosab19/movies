import api from '../../../services/axios.js';
import { WATCHLIST_STATUS } from '../../../shared/utils/constants.js';

function normalizeWatchlist(payload) {
  const source = payload?.data ?? payload;
  if (Array.isArray(source)) return source;
  if (Array.isArray(source?.items)) return source.items;
  if (Array.isArray(source?.watchlist)) return source.watchlist;
  return [];
}

function normalizeWatchlistItem(payload) {
  const source = payload?.data ?? payload;
  return source?.item ?? source;
}

export const watchlistApi = {
  async getWatchlist(config = {}) {
    const { data } = await api.get('/watchlist', config);
    return normalizeWatchlist(data);
  },

  async addToWatchlist(movieId, status = WATCHLIST_STATUS.WANT_TO_WATCH) {
    const { data } = await api.post('/watchlist', { movieId, status });
    return normalizeWatchlistItem(data);
  },

  async updateStatus(movieId, status) {
    const { data } = await api.patch(`/watchlist/${movieId}`, { status });
    return normalizeWatchlistItem(data);
  },

  async removeFromWatchlist(movieId) {
    await api.delete(`/watchlist/${movieId}`);
  },
};
