import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { moviesApi } from '../api/moviesApi.js';

export const MOVIE_ACTOR_ROLES = Object.freeze({
  STAR: 'star',
  GUEST: 'guest',
});

export const MOVIE_ACTOR_ROLE_OPTIONS = Object.freeze([
  { value: MOVIE_ACTOR_ROLES.STAR, label: 'Star' },
  { value: MOVIE_ACTOR_ROLES.GUEST, label: 'Guest' },
]);

export function formatActorRoleLabel(role) {
  const normalized = normalizeActorRole(role);
  if (normalized === MOVIE_ACTOR_ROLES.STAR) return 'Star';
  if (normalized === MOVIE_ACTOR_ROLES.GUEST) return 'Guest';
  return typeof role === 'string' ? role : '';
}

export function normalizeActorId(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric <= 0) return null;
  return numeric;
}

export function normalizeActorRole(role) {
  if (typeof role !== 'string') return '';
  return role.trim().toLowerCase();
}

export function normalizeCastMember(item = {}, { defaultRole = '' } = {}) {
  const actorId = normalizeActorId(item?.actor_id ?? item?.id);
  const rawRole = normalizeActorRole(item?.role);
  const role =
    rawRole === MOVIE_ACTOR_ROLES.STAR || rawRole === MOVIE_ACTOR_ROLES.GUEST
      ? rawRole
      : defaultRole;

  return {
    actor_id: actorId,
    name: typeof item?.name === 'string' ? item.name.trim() : '',
    image_url: typeof item?.image_url === 'string' ? item.image_url : '',
    role,
    character_name:
      typeof item?.character_name === 'string' ? item.character_name : '',
  };
}

export function getInitialMovieCast(movie) {
  const rawActors = Array.isArray(movie?.actors) ? movie.actors : [];
  const seen = new Set();
  const normalized = [];

  for (const actor of rawActors) {
    const member = normalizeCastMember(actor);
    if (member.actor_id === null || seen.has(member.actor_id)) continue;
    seen.add(member.actor_id);
    normalized.push(member);
  }

  return normalized;
}

export function addActorToCastList(
  castList = [],
  actor,
  { role = MOVIE_ACTOR_ROLES.STAR, character_name = '' } = {}
) {
  const normalized = normalizeCastMember(
    {
      ...actor,
      role,
      character_name,
    },
    { defaultRole: MOVIE_ACTOR_ROLES.STAR }
  );

  if (normalized.actor_id === null) {
    return Array.isArray(castList) ? castList : [];
  }

  const current = Array.isArray(castList) ? castList : [];
  if (current.some((item) => normalizeActorId(item.actor_id) === normalized.actor_id)) {
    return current;
  }

  return [...current, normalized];
}

export function updateCastMemberInList(castList = [], actorId, updates = {}) {
  const targetId = normalizeActorId(actorId);
  if (targetId === null || !Array.isArray(castList)) return [];

  return castList.map((member) => {
    if (normalizeActorId(member.actor_id) !== targetId) {
      return member;
    }

    const nextRole =
      updates.role !== undefined ? normalizeActorRole(updates.role) : member.role;
    const nextCharacterName =
      updates.character_name !== undefined
        ? String(updates.character_name)
        : member.character_name;

    return {
      ...member,
      role: nextRole,
      character_name: nextCharacterName,
    };
  });
}

export function removeActorFromCastList(castList = [], actorId) {
  const targetId = normalizeActorId(actorId);
  if (targetId === null || !Array.isArray(castList)) return [];
  return castList.filter(
    (member) => normalizeActorId(member.actor_id) !== targetId
  );
}

export function validateCastMember(member = {}) {
  const actorId = normalizeActorId(member?.actor_id ?? member?.id);
  if (actorId === null) {
    return 'Select a valid actor.';
  }

  const role = normalizeActorRole(member?.role);
  if (role !== MOVIE_ACTOR_ROLES.STAR && role !== MOVIE_ACTOR_ROLES.GUEST) {
    return 'Role must be "star" or "guest".';
  }

  return '';
}

export function validateMovieCastList(castList = []) {
  const list = Array.isArray(castList) ? castList : [];
  const errorsByActorId = {};
  let firstError = '';

  for (const member of list) {
    const message = validateCastMember(member);
    if (message) {
      const actorId = normalizeActorId(member?.actor_id ?? member?.id);
      if (actorId !== null) {
        errorsByActorId[actorId] = message;
      }
      if (!firstError) {
        firstError = member?.name
          ? `${member.name}: ${message}`
          : message;
      }
    }
  }

  return {
    isValid: !firstError,
    errorsByActorId,
    firstError,
  };
}

export function buildAddActorPayload(member = {}) {
  const actorId = normalizeActorId(member?.actor_id ?? member?.id);
  const role = normalizeActorRole(member?.role) || MOVIE_ACTOR_ROLES.STAR;
  const characterName =
    typeof member?.character_name === 'string'
      ? member.character_name.trim()
      : '';

  const payload = {
    actor_id: actorId,
    role,
  };

  if (characterName !== '') {
    payload.character_name = characterName;
  }

  return payload;
}

export function diffMovieCast(initialCast = [], currentCast = []) {
  const initialMap = new Map();
  const currentMap = new Map();

  for (const item of Array.isArray(initialCast) ? initialCast : []) {
    const member = normalizeCastMember(item);
    if (member.actor_id !== null) {
      initialMap.set(member.actor_id, member);
    }
  }

  for (const item of Array.isArray(currentCast) ? currentCast : []) {
    const member = normalizeCastMember(item);
    if (member.actor_id !== null) {
      currentMap.set(member.actor_id, member);
    }
  }

  const toAdd = [];
  const toUpdate = [];
  const toRemove = [];

  for (const [actorId, prevMember] of initialMap.entries()) {
    if (!currentMap.has(actorId)) {
      toRemove.push({
        type: 'remove',
        actor_id: actorId,
        name: prevMember.name,
        image_url: prevMember.image_url,
        member: prevMember,
      });
    }
  }

  for (const [actorId, nextMember] of currentMap.entries()) {
    const prevMember = initialMap.get(actorId);
    if (!prevMember) {
      toAdd.push({
        type: 'add',
        actor_id: actorId,
        name: nextMember.name,
        image_url: nextMember.image_url,
        member: nextMember,
        payload: buildAddActorPayload(nextMember),
      });
      continue;
    }

    const patchPayload = {};
    if (nextMember.role !== prevMember.role && nextMember.role) {
      patchPayload.role = nextMember.role;
    }

    const prevChar = (prevMember.character_name ?? '').trim();
    const nextChar = (nextMember.character_name ?? '').trim();
    if (nextChar !== prevChar) {
      patchPayload.character_name = nextChar;
    }

    if (Object.keys(patchPayload).length > 0) {
      toUpdate.push({
        type: 'update',
        actor_id: actorId,
        name: nextMember.name,
        image_url: nextMember.image_url,
        member: nextMember,
        payload: patchPayload,
      });
    }
  }

  return {
    toAdd,
    toUpdate,
    toRemove,
    operations: [...toRemove, ...toUpdate, ...toAdd],
    hasChanges: toAdd.length > 0 || toUpdate.length > 0 || toRemove.length > 0,
  };
}

function toFailedActorEntry(actor, errorMessage) {
  const member = normalizeCastMember(actor, {
    defaultRole: MOVIE_ACTOR_ROLES.STAR,
  });
  return {
    ...member,
    errorMessage,
  };
}

export async function linkActorsSequentially({
  movieId,
  actors = [],
  apiClient = moviesApi,
}) {
  const linkedActors = [];
  const failedActors = [];

  for (const actor of Array.isArray(actors) ? actors : []) {
    const member = normalizeCastMember(actor, {
      defaultRole: MOVIE_ACTOR_ROLES.STAR,
    });
    if (member.actor_id === null) {
      failedActors.push(
        toFailedActorEntry(actor, 'Invalid actor ID; cannot link actor.')
      );
      continue;
    }

    try {
      await apiClient.addActorToMovie(movieId, buildAddActorPayload(member));
      linkedActors.push(member);
    } catch (err) {
      failedActors.push(
        toFailedActorEntry(
          member,
          extractErrorMessage(err, 'Could not link actor to movie.')
        )
      );
    }
  }

  return { linkedActors, failedActors };
}

export async function resolveCreatedMovieId({
  createdResult = null,
  title = '',
  apiClient = moviesApi,
}) {
  if (createdResult?.id !== null && createdResult?.id !== undefined) {
    return createdResult.id;
  }

  if (typeof apiClient.resolveMovieIdByTitle === 'function') {
    return apiClient.resolveMovieIdByTitle(title);
  }

  return null;
}

export async function executeCreateMovieWithCast({
  formData,
  title = '',
  selectedActors = [],
  apiClient = moviesApi,
}) {
  const created = await apiClient.createMovie(formData);
  const normalizedActors = (Array.isArray(selectedActors) ? selectedActors : [])
    .map((actor) =>
      normalizeCastMember(actor, { defaultRole: MOVIE_ACTOR_ROLES.STAR })
    )
    .filter((actor) => actor.actor_id !== null);

  if (normalizedActors.length === 0) {
    return {
      status: 'created',
      movieCreated: true,
      movieId: created?.id ?? null,
      movie: created?.movie ?? null,
      title,
      linkedActors: [],
      failedActors: [],
      errorMessage: '',
    };
  }

  let resolvedMovieId = null;
  let lookupError = '';
  try {
    resolvedMovieId = await resolveCreatedMovieId({
      createdResult: created,
      title,
      apiClient,
    });
  } catch (err) {
    lookupError = extractErrorMessage(
      err,
      'Movie was saved, but its ID could not be loaded to link cast members.'
    );
  }

  if (resolvedMovieId === null || resolvedMovieId === undefined) {
    const reason =
      lookupError ||
      'Movie was saved, but its ID could not be determined to link cast members.';
    return {
      status: 'partial_failure',
      movieCreated: true,
      movieId: null,
      movie: created?.movie ?? null,
      title,
      linkedActors: [],
      failedActors: normalizedActors.map((actor) =>
        toFailedActorEntry(actor, reason)
      ),
      errorMessage: reason,
    };
  }

  const { linkedActors, failedActors } = await linkActorsSequentially({
    movieId: resolvedMovieId,
    actors: normalizedActors,
    apiClient,
  });

  if (failedActors.length > 0) {
    const failedNames = failedActors
      .map((actor) => actor.name || `Actor #${actor.actor_id}`)
      .join(', ');
    return {
      status: 'partial_failure',
      movieCreated: true,
      movieId: resolvedMovieId,
      movie: created?.movie ?? null,
      title,
      linkedActors,
      failedActors,
      errorMessage: `Movie was saved, but failed to link: ${failedNames}.`,
    };
  }

  return {
    status: 'created',
    movieCreated: true,
    movieId: resolvedMovieId,
    movie: created?.movie ?? null,
    title,
    linkedActors,
    failedActors: [],
    errorMessage: '',
  };
}

export async function retryFailedActorLinks({
  movieId = null,
  title = '',
  failedActors = [],
  apiClient = moviesApi,
}) {
  const remaining = Array.isArray(failedActors) ? failedActors : [];
  if (remaining.length === 0) {
    return {
      status: 'created',
      movieCreated: true,
      movieId,
      title,
      linkedActors: [],
      failedActors: [],
      errorMessage: '',
    };
  }

  let targetMovieId = movieId;
  if (targetMovieId === null || targetMovieId === undefined) {
    try {
      targetMovieId = await resolveCreatedMovieId({
        createdResult: null,
        title,
        apiClient,
      });
    } catch (err) {
      const reason = extractErrorMessage(
        err,
        'Could not locate the saved movie to retry cast linking.'
      );
      return {
        status: 'partial_failure',
        movieCreated: true,
        movieId: null,
        title,
        linkedActors: [],
        failedActors: remaining.map((actor) => toFailedActorEntry(actor, reason)),
        errorMessage: reason,
      };
    }

    if (targetMovieId === null || targetMovieId === undefined) {
      const reason =
        'Could not locate the saved movie ID yet. Please retry or manage cast from the movie details page.';
      return {
        status: 'partial_failure',
        movieCreated: true,
        movieId: null,
        title,
        linkedActors: [],
        failedActors: remaining.map((actor) => toFailedActorEntry(actor, reason)),
        errorMessage: reason,
      };
    }
  }

  const { linkedActors, failedActors: nextFailed } =
    await linkActorsSequentially({
      movieId: targetMovieId,
      actors: remaining,
      apiClient,
    });

  if (nextFailed.length > 0) {
    const failedNames = nextFailed
      .map((actor) => actor.name || `Actor #${actor.actor_id}`)
      .join(', ');
    return {
      status: 'partial_failure',
      movieCreated: true,
      movieId: targetMovieId,
      title,
      linkedActors,
      failedActors: nextFailed,
      errorMessage: `Still could not link: ${failedNames}.`,
    };
  }

  return {
    status: 'created',
    movieCreated: true,
    movieId: targetMovieId,
    title,
    linkedActors,
    failedActors: [],
    errorMessage: '',
  };
}

export async function runMovieCastOperations({
  movieId,
  operations = [],
  apiClient = moviesApi,
}) {
  const succeededOperations = [];
  const failedOperations = [];

  for (const op of Array.isArray(operations) ? operations : []) {
    try {
      if (op.type === 'remove') {
        await apiClient.removeActorFromMovie(movieId, op.actor_id);
      } else if (op.type === 'update') {
        await apiClient.updateMovieActor(movieId, op.actor_id, op.payload);
      } else if (op.type === 'add') {
        await apiClient.addActorToMovie(movieId, op.payload);
      }
      succeededOperations.push(op);
    } catch (err) {
      failedOperations.push({
        ...op,
        errorMessage: extractErrorMessage(
          err,
          op.type === 'remove'
            ? 'Could not remove actor from movie.'
            : op.type === 'update'
              ? 'Could not update cast role.'
              : 'Could not add actor to movie.'
        ),
      });
    }
  }

  return {
    hasFailures: failedOperations.length > 0,
    succeededOperations,
    failedOperations,
  };
}

export function applyCastOperationsToBaseline(
  initialCast = [],
  succeededOperations = []
) {
  let nextBaseline = Array.isArray(initialCast) ? [...initialCast] : [];

  for (const op of succeededOperations) {
    if (op.type === 'remove') {
      nextBaseline = removeActorFromCastList(nextBaseline, op.actor_id);
    } else if (op.type === 'update') {
      nextBaseline = updateCastMemberInList(nextBaseline, op.actor_id, {
        ...(op.payload?.role !== undefined ? { role: op.payload.role } : {}),
        ...(Object.prototype.hasOwnProperty.call(
          op.payload ?? {},
          'character_name'
        )
          ? { character_name: op.payload.character_name }
          : {}),
      });
    } else if (op.type === 'add' && op.member) {
      nextBaseline = addActorToCastList(nextBaseline, op.member, {
        role: op.member.role,
        character_name: op.member.character_name,
      });
    }
  }

  return nextBaseline;
}

export async function executeMovieCastChanges({
  movieId,
  initialCast = [],
  currentCast = [],
  apiClient = moviesApi,
}) {
  const { operations } = diffMovieCast(initialCast, currentCast);
  if (operations.length === 0) {
    return {
      hasFailures: false,
      succeededOperations: [],
      failedOperations: [],
      nextBaseline: getInitialMovieCast({ actors: initialCast }),
    };
  }

  const { hasFailures, succeededOperations, failedOperations } =
    await runMovieCastOperations({
      movieId,
      operations,
      apiClient,
    });

  return {
    hasFailures,
    succeededOperations,
    failedOperations,
    nextBaseline: applyCastOperationsToBaseline(
      initialCast,
      succeededOperations
    ),
  };
}
