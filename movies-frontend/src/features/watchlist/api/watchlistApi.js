import api from '../../../services/axios.js';
import {
  WATCHLIST_ENDPOINTS,
  WATCHLIST_STATUS,
} from '../../../shared/utils/constants.js';

export function mapWatchlistItem(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    movie_id: item.movie_id,
    title: item.title ?? '',
    poster_url: item.poster_url ?? '',
    set_at: item.set_at ?? null,
    status: item.status ?? WATCHLIST_STATUS.LISTED,
  };
}

export const watchlistApi = {
  async getWatchlist(config = {}) {
    const { data } = await api.get(WATCHLIST_ENDPOINTS.ME, config);
    if (!Array.isArray(data)) return [];
    return data.map(mapWatchlistItem).filter(Boolean);
  },

  async addToWatchlist(movieId) {
    await api.post(WATCHLIST_ENDPOINTS.byMovieId(movieId));
  },

  async updateStatus(movieId, status) {
    await api.patch(WATCHLIST_ENDPOINTS.byMovieId(movieId), { status });
  },

  async removeFromWatchlist(movieId) {
    await api.delete(WATCHLIST_ENDPOINTS.byMovieId(movieId));
  },
};
