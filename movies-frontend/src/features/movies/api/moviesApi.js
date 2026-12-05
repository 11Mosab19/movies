import api from '../../../services/axios.js';
import { MOVIE_ENDPOINTS } from '../../../shared/utils/constants.js';
import { toDateInputValue } from '../../../shared/utils/formatters.js';
import { isFileLike } from '../../../shared/utils/imageUtils.js';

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

export function extractMovieIdFromLocation(headers) {
  if (!headers || typeof headers !== 'object') return null;
  const location = headers.location ?? headers.Location ?? '';
  if (typeof location !== 'string' || !location.trim()) return null;

  const match = location.trim().match(/\/movies\/([^/?#]+)\/?$/i);
  if (!match?.[1]) return null;

  const rawId = decodeURIComponent(match[1]);
  const numericId = Number(rawId);
  return Number.isInteger(numericId) && numericId > 0 ? numericId : rawId;
}

export function extractMovieMutationResult(payload, headers = null) {
  const locationId = extractMovieIdFromLocation(headers);

  if (!payload || typeof payload !== 'object') {
    return locationId !== null
      ? { id: locationId, movie: null, message: '' }
      : null;
  }

  const candidate =
    payload.movie && typeof payload.movie === 'object'
      ? payload.movie
      : payload.data && typeof payload.data === 'object'
        ? payload.data
        : payload;

  const id =
    candidate?.id ?? candidate?.movie_id ?? payload.id ?? locationId ?? null;
  const hasDetailFields =
    candidate &&
    typeof candidate === 'object' &&
    ('title' in candidate ||
      'story_line' in candidate ||
      'category' in candidate);

  return {
    id: id !== undefined && id !== '' ? id : null,
    movie:
      hasDetailFields && id !== null && id !== undefined
        ? mapMovieDetails({ ...candidate, id })
        : null,
    message: typeof payload.message === 'string' ? payload.message : '',
  };
}

export function buildMovieFormData(payload = {}) {
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    return payload;
  }

  const formData = new FormData();
  const source = payload && typeof payload === 'object' ? payload : {};

  const stringFields = [
    'title',
    'story_line',
    'producer_name',
    'category',
    'status',
  ];

  for (const field of stringFields) {
    if (source[field] !== undefined && source[field] !== null) {
      const trimmed = String(source[field]).trim();
      if (trimmed !== '') {
        formData.append(field, trimmed);
      }
    }
  }

  if (source.release_date !== undefined && source.release_date !== null) {
    const normalizedDate = toDateInputValue(String(source.release_date));
    if (normalizedDate) {
      formData.append('release_date', normalizedDate);
    }
  }

  if (source.imdb_rating !== undefined && source.imdb_rating !== null) {
    const rawRating = String(source.imdb_rating).trim();
    if (rawRating !== '') {
      const numericRating = Number(rawRating);
      if (Number.isFinite(numericRating)) {
        formData.append('imdb_rating', String(numericRating));
      }
    }
  }

  if (isFileLike(source.image)) {
    formData.append('image', source.image);
  }

  return formData;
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
    const formData = buildMovieFormData(payload);
    const response = await api.post(MOVIE_ENDPOINTS.BASE, formData);
    return extractMovieMutationResult(response?.data, response?.headers);
  },

  async resolveMovieIdByTitle(title, config = {}) {
    const trimmed = typeof title === 'string' ? title.trim() : '';
    if (!trimmed) return null;

    const findExactMatch = (list = []) => {
      if (!Array.isArray(list) || list.length === 0) return null;
      const strictMatch = list.find((item) => item?.title === trimmed);
      if (strictMatch?.id != null) return strictMatch.id;

      const lower = trimmed.toLowerCase();
      const ciMatches = list.filter(
        (item) =>
          typeof item?.title === 'string' &&
          item.title.trim().toLowerCase() === lower &&
          item?.id != null
      );
      return ciMatches.length === 1 ? ciMatches[0].id : null;
    };

    const firstPage = await moviesApi.getMovies(
      { search: trimmed, page: 1, limit: 50 },
      config
    );
    const firstMatch = findExactMatch(firstPage?.movies);
    if (firstMatch != null) return firstMatch;

    if (!trimmed.includes('/')) {
      try {
        const directMatches = await moviesApi.searchMoviesByTitle(
          trimmed,
          config
        );
        const exactDirectMatch = findExactMatch(directMatches);
        if (exactDirectMatch != null) return exactDirectMatch;
      } catch (err) {
        if (err?.response?.status !== 404) {
          throw err;
        }
      }
    }

    const totalPages = Number(firstPage?.pagination?.total_pages ?? 1);
    const maxPages = Math.min(totalPages, 5);
    for (let page = 2; page <= maxPages; page += 1) {
      const nextPage = await moviesApi.getMovies(
        { search: trimmed, page, limit: 50 },
        config
      );
      const matchId = findExactMatch(nextPage?.movies);
      if (matchId != null) return matchId;
    }

    return null;
  },

  async updateMovie(movieId, payload) {
    const formData = buildMovieFormData(payload);
    const response = await api.patch(MOVIE_ENDPOINTS.byId(movieId), formData);
    return extractMovieMutationResult(response?.data, response?.headers);
  },

  async deleteMovie(movieId) {
    await api.delete(MOVIE_ENDPOINTS.byId(movieId));
  },

  async addActorToMovie(movieId, payload = {}) {
    const actorId = Number(payload?.actor_id);
    if (!Number.isInteger(actorId) || actorId <= 0) {
      throw new Error('A valid actor_id is required.');
    }

    const role =
      typeof payload?.role === 'string'
        ? payload.role.trim().toLowerCase()
        : '';
    if (role !== 'star' && role !== 'guest') {
      throw new Error('Actor role must be "star" or "guest".');
    }

    const body = {
      actor_id: actorId,
      role,
    };

    if (typeof payload?.character_name === 'string') {
      const trimmedChar = payload.character_name.trim();
      if (trimmedChar !== '') {
        body.character_name = trimmedChar;
      }
    }

    await api.post(MOVIE_ENDPOINTS.movieActors(movieId), body);
  },

  async updateMovieActor(movieId, actorId, payload = {}) {
    const body = {};

    if (payload?.role !== undefined && payload?.role !== null) {
      const role = String(payload.role).trim().toLowerCase();
      if (role !== 'star' && role !== 'guest') {
        throw new Error('Actor role must be "star" or "guest".');
      }
      body.role = role;
    }

    if (
      Object.prototype.hasOwnProperty.call(payload, 'character_name') &&
      payload.character_name !== undefined &&
      payload.character_name !== null
    ) {
      body.character_name = String(payload.character_name).trim();
    }

    if (Object.keys(body).length === 0) {
      throw new Error(
        'Provide at least one field (role or character_name) to update cast details.'
      );
    }

    await api.patch(MOVIE_ENDPOINTS.movieActorById(movieId, actorId), body);
  },

  async removeActorFromMovie(movieId, actorId) {
    await api.delete(MOVIE_ENDPOINTS.movieActorById(movieId, actorId));
  },
};
