import api from '../../../services/axios.js';
import { ACTOR_ENDPOINTS } from '../../../shared/utils/constants.js';
import { toDateInputValue } from '../../../shared/utils/formatters.js';
import { isFileLike } from '../../../shared/utils/imageUtils.js';

export function mapActorSummary(actor) {
  if (!actor || typeof actor !== 'object') return null;
  return {
    id: actor.id,
    name: actor.name ?? '',
    image_url: actor.image_url ?? '',
  };
}

export function mapMovieInActor(movie) {
  if (!movie || typeof movie !== 'object') return null;
  return {
    movie_id: movie.movie_id,
    title: movie.title ?? '',
    role: movie.role ?? '',
    character_name: movie.character_name ?? '',
  };
}

export function mapActorDetails(actor) {
  if (!actor || typeof actor !== 'object') return null;
  return {
    id: actor.id,
    name: actor.name ?? '',
    date_of_birth: actor.date_of_birth ?? null,
    home_land: actor.home_land ?? '',
    image_url: actor.image_url ?? '',
    movies: Array.isArray(actor.movies)
      ? actor.movies.map(mapMovieInActor).filter(Boolean)
      : [],
  };
}

export function extractActorMutationResult(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const candidate =
    payload.actor && typeof payload.actor === 'object'
      ? payload.actor
      : payload.data && typeof payload.data === 'object'
        ? payload.data
        : payload;

  const id = candidate?.id ?? candidate?.actor_id ?? payload.id ?? null;
  const hasDetailFields =
    candidate &&
    typeof candidate === 'object' &&
    ('name' in candidate || 'home_land' in candidate || 'date_of_birth' in candidate);

  return {
    id: id !== undefined && id !== '' ? id : null,
    actor:
      hasDetailFields && id !== null && id !== undefined
        ? mapActorDetails({ ...candidate, id })
        : null,
    message: typeof payload.message === 'string' ? payload.message : '',
  };
}

export function buildActorFormData(payload = {}) {
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    return payload;
  }

  const formData = new FormData();
  const source = payload && typeof payload === 'object' ? payload : {};

  if (source.name !== undefined && source.name !== null) {
    const trimmed = String(source.name).trim();
    if (trimmed !== '') {
      formData.append('name', trimmed);
    }
  }

  if (source.home_land !== undefined && source.home_land !== null) {
    const trimmed = String(source.home_land).trim();
    if (trimmed !== '') {
      formData.append('home_land', trimmed);
    }
  }

  if (source.date_of_birth !== undefined && source.date_of_birth !== null) {
    const normalizedDate = toDateInputValue(String(source.date_of_birth));
    if (normalizedDate) {
      formData.append('date_of_birth', normalizedDate);
    }
  }

  if (isFileLike(source.image)) {
    formData.append('image', source.image);
  }

  return formData;
}

export const actorsApi = {
  async getActors({ name = '' } = {}, config = {}) {
    const params = {};
    if (typeof name === 'string' && name.trim()) {
      params.name = name.trim();
    }

    try {
      const { data } = await api.get(ACTOR_ENDPOINTS.BASE, {
        ...config,
        params,
      });
      if (!Array.isArray(data)) return [];
      return data.map(mapActorSummary).filter(Boolean);
    } catch (err) {
      // Backend returns 404 ErrActorNotFound when zero actors match the query
      if (err?.response?.status === 404) {
        return [];
      }
      throw err;
    }
  },

  async getActorById(actorId, config = {}) {
    const { data } = await api.get(ACTOR_ENDPOINTS.byId(actorId), config);
    return mapActorDetails(data);
  },

  async createActor(payload) {
    const formData = buildActorFormData(payload);
    const { data } = await api.post(ACTOR_ENDPOINTS.BASE, formData);
    return extractActorMutationResult(data);
  },

  async updateActor(actorId, payload) {
    const formData = buildActorFormData(payload);
    const { data } = await api.patch(ACTOR_ENDPOINTS.byId(actorId), formData);
    return extractActorMutationResult(data);
  },

  async deleteActor(actorId) {
    await api.delete(ACTOR_ENDPOINTS.byId(actorId));
  },
};
