import api from '../../../services/axios.js';

function normalizeMoviesList(payload) {
  const source = payload?.data ?? payload ?? {};
  if (Array.isArray(source)) {
    return {
      items: source,
      total: source.length,
      page: 1,
      totalPages: 1,
    };
  }

  const items = source.movies ?? source.items ?? source.results ?? [];
  const total = Number(source.total ?? source.totalCount ?? items.length) || 0;
  const page = Number(source.page ?? source.currentPage ?? 1) || 1;
  const totalPages =
    Number(source.totalPages ?? source.pages ?? 1) || 1;

  return { items, total, page, totalPages };
}

function normalizeMovie(payload) {
  const source = payload?.data ?? payload ?? {};
  return source.movie ?? source;
}

export const moviesApi = {
  async getMovies(params = {}, config = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== '' && value !== null && value !== undefined
      )
    );
    const { data } = await api.get('/movies', {
      ...config,
      params: cleanParams,
    });
    return normalizeMoviesList(data);
  },

  async getMovieById(movieId, config = {}) {
    const { data } = await api.get(`/movies/${movieId}`, config);
    return normalizeMovie(data);
  },

  async createMovie(payload) {
    const { data } = await api.post('/movies', payload);
    return normalizeMovie(data);
  },

  async updateMovie(movieId, payload) {
    const { data } = await api.patch(`/movies/${movieId}`, payload);
    return normalizeMovie(data);
  },

  async deleteMovie(movieId) {
    await api.delete(`/movies/${movieId}`);
  },
};
