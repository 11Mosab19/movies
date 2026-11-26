import api from '../../../services/axios.js';
import { MOVIE_ENDPOINTS } from '../../../shared/utils/constants.js';

export const DEFAULT_MOVIES_PAGE = 1;
export const DEFAULT_MOVIES_LIMIT = 10;

export function mapMovieSummary(movie) {
  if (!movie || typeof movie !== 'object') return null;
  return {
    id: movie.id,
    title: movie.title ?? '',
    poster_url: movie.poster_url ?? '',
    category: movie.category ?? '',
    imdb_rating: movie.imdb_rating ?? null,
    internal_rating: Number(movie.internal_rating ?? 0),
  };
}

export function mapPopularMovie(movie) {
  const summary = mapMovieSummary(movie);
  if (!summary) return null;
  return {
    ...summary,
    reviews_count: Number(movie.reviews_count ?? 0),
  };
}

export function mapMovieDetails(movie) {
  if (!movie || typeof movie !== 'object') return null;
  return {
    id: movie.id,
    title: movie.title ?? '',
    story_line: movie.story_line ?? '',
    producer_name: movie.producer_name ?? '',
    imdb_rating: movie.imdb_rating ?? null,
    internal_rating: Number(movie.internal_rating ?? 0),
    status: movie.status ?? '',
    release_date: movie.release_date ?? null,
    category: movie.category ?? '',
    poster_url: movie.poster_url ?? '',
    actors: Array.isArray(movie.actors)
      ? movie.actors.map((actor) => ({
          actor_id: actor.actor_id,
          name: actor.name ?? '',
          image_url: actor.image_url ?? '',
          role: actor.role ?? '',
          character_name: actor.character_name ?? '',
        }))
      : [],
  };
}

export function mapHomeResponse(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  return {
    popular_movies: Array.isArray(source.popular_movies)
      ? source.popular_movies.map(mapPopularMovie).filter(Boolean)
      : [],
    top_rated_movies: Array.isArray(source.top_rated_movies)
      ? source.top_rated_movies.map(mapMovieSummary).filter(Boolean)
      : [],
    upcoming_movies: Array.isArray(source.upcoming_movies)
      ? source.upcoming_movies.map(mapMovieSummary).filter(Boolean)
      : [],
    categories: Array.isArray(source.categories)
      ? source.categories.filter((category) => typeof category === 'string')
      : [],
  };
}

export function mapPaginatedMoviesResponse(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const pagination =
    source.pagination && typeof source.pagination === 'object'
      ? source.pagination
      : {};

  return {
    movies: Array.isArray(source.movies)
      ? source.movies.map(mapMovieSummary).filter(Boolean)
      : [],
    pagination: {
      page: Number(pagination.page ?? DEFAULT_MOVIES_PAGE),
      limit: Number(pagination.limit ?? DEFAULT_MOVIES_LIMIT),
      total: Number(pagination.total ?? 0),
      total_pages: Number(pagination.total_pages ?? 0),
    },
  };
}

function mapMovieSummaryList(payload) {
  if (!Array.isArray(payload)) return [];
  return payload.map(mapMovieSummary).filter(Boolean);
}

export const moviesApi = {
  async getHome(config = {}) {
    const { data } = await api.get(MOVIE_ENDPOINTS.HOME, config);
    return mapHomeResponse(data);
  },

  async getMovies(
    {
      search,
      category,
      page = DEFAULT_MOVIES_PAGE,
      limit = DEFAULT_MOVIES_LIMIT,
    } = {},
    config = {}
  ) {
    const params = {
      page,
      limit,
    };

    if (typeof search === 'string' && search.trim()) {
      params.search = search.trim();
    }

    if (typeof category === 'string' && category.trim()) {
      params.category = category.trim();
    }

    const { data } = await api.get(MOVIE_ENDPOINTS.BASE, {
      ...config,
      params,
    });
    return mapPaginatedMoviesResponse(data);
  },

  async getMovieById(movieId, config = {}) {
    const { data } = await api.get(MOVIE_ENDPOINTS.byId(movieId), config);
    return mapMovieDetails(data);
  },

  async searchMoviesByTitle(title, config = {}) {
    const { data } = await api.get(
      MOVIE_ENDPOINTS.searchByTitle(title),
      config
    );
    return mapMovieSummaryList(data);
  },

  async getMoviesByCategory(category, config = {}) {
    const { data } = await api.get(
      MOVIE_ENDPOINTS.byCategory(category),
      config
    );
    return mapMovieSummaryList(data);
  },

  async getMoviesByProducer(producerName, config = {}) {
    const { data } = await api.get(
      MOVIE_ENDPOINTS.byProducer(producerName),
      config
    );
    return mapMovieSummaryList(data);
  },

  async getTopRatedMovies(config = {}) {
    const { data } = await api.get(MOVIE_ENDPOINTS.TOP_RATED, config);
    return mapMovieSummaryList(data);
  },

  async getUpcomingMovies(config = {}) {
    const { data } = await api.get(MOVIE_ENDPOINTS.UPCOMING, config);
    return mapMovieSummaryList(data);
  },

  async createMovie(payload) {
    const config =
      typeof FormData !== 'undefined' && payload instanceof FormData
        ? { headers: { 'Content-Type': 'multipart/form-data' } }
        : undefined;
    await api.post(MOVIE_ENDPOINTS.BASE, payload, config);
  },

  async updateMovie(movieId, payload) {
    const config =
      typeof FormData !== 'undefined' && payload instanceof FormData
        ? { headers: { 'Content-Type': 'multipart/form-data' } }
        : undefined;
    await api.patch(MOVIE_ENDPOINTS.byId(movieId), payload, config);
  },

  async deleteMovie(movieId) {
    await api.delete(MOVIE_ENDPOINTS.byId(movieId));
  },
};
