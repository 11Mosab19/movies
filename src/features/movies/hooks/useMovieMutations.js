import { useCallback, useRef, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { moviesApi } from '../api/moviesApi.js';
import {
  executeCreateMovieWithCast,
  executeMovieCastChanges,
  retryFailedActorLinks,
  runMovieCastOperations,
} from '../utils/movieCast.js';

export function createMovieMutationController({
  apiClient = moviesApi,
  onStateChange = () => {},
} = {}) {
  let activeAction = null;

  const runMutation = async (busyKey, fallbackMessage, action) => {
    if (activeAction) {
      return activeAction;
    }

    onStateChange({ [busyKey]: true, error: '' });

    activeAction = (async () => {
      try {
        const result = await action();
        onStateChange({ [busyKey]: false, error: '' });
        return result;
      } catch (err) {
        const message = extractErrorMessage(err, fallbackMessage);
        onStateChange({ [busyKey]: false, error: message });
        throw err;
      } finally {
        activeAction = null;
      }
    })();

    return activeAction;
  };

  return {
    createMovie: (payload) =>
      runMutation('isSubmitting', 'Could not create movie.', () =>
        apiClient.createMovie(payload)
      ),
    createMovieWithCast: (options) =>
      runMutation('isSubmitting', 'Could not create movie.', () =>
        executeCreateMovieWithCast({ ...options, apiClient })
      ),
    retryActorLinking: (options) =>
      runMutation('isSubmitting', 'Could not link failed actors.', () =>
        retryFailedActorLinks({ ...options, apiClient })
      ),
    updateMovie: (movieId, payload) =>
      runMutation('isSubmitting', 'Could not update movie.', () =>
        apiClient.updateMovie(movieId, payload)
      ),
    deleteMovie: (movieId) =>
      runMutation('isDeleting', 'Could not delete movie.', () =>
        apiClient.deleteMovie(movieId)
      ),
    addActorToMovie: (movieId, payload) =>
      runMutation('isSubmitting', 'Could not add actor to movie.', () =>
        apiClient.addActorToMovie(movieId, payload)
      ),
    updateMovieActor: (movieId, actorId, payload) =>
      runMutation('isSubmitting', 'Could not update cast role.', () =>
        apiClient.updateMovieActor(movieId, actorId, payload)
      ),
    removeActorFromMovie: (movieId, actorId) =>
      runMutation('isSubmitting', 'Could not remove actor from movie.', () =>
        apiClient.removeActorFromMovie(movieId, actorId)
      ),
    syncMovieCast: (options) =>
      runMutation('isSubmitting', 'Could not update movie cast.', () =>
        executeMovieCastChanges({ ...options, apiClient })
      ),
    retryCastOperations: (options) =>
      runMutation('isSubmitting', 'Could not retry failed cast changes.', () =>
        runMovieCastOperations({ ...options, apiClient })
      ),
  };
}

export function useMovieMutations() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const lockRef = useRef(false);

  const clearError = useCallback(() => {
    setError('');
  }, []);

  const runLocked = useCallback(
    async (setBusy, fallbackMessage, task, lockedReturnValue = null) => {
      if (lockRef.current) return lockedReturnValue;
      lockRef.current = true;
      setBusy(true);
      setError('');
      try {
        return await task();
      } catch (err) {
        setError(extractErrorMessage(err, fallbackMessage));
        throw err;
      } finally {
        lockRef.current = false;
        setBusy(false);
      }
    },
    []
  );

  const createMovie = useCallback(
    (payload) =>
      runLocked(setIsSubmitting, 'Could not create movie.', () =>
        moviesApi.createMovie(payload)
      ),
    [runLocked]
  );

  const createMovieWithCast = useCallback(
    (options) =>
      runLocked(setIsSubmitting, 'Could not create movie.', () =>
        executeCreateMovieWithCast({ ...options, apiClient: moviesApi })
      ),
    [runLocked]
  );

  const retryActorLinking = useCallback(
    (options) =>
      runLocked(setIsSubmitting, 'Could not link failed actors.', () =>
        retryFailedActorLinks({ ...options, apiClient: moviesApi })
      ),
    [runLocked]
  );

  const updateMovie = useCallback(
    (movieId, payload) =>
      runLocked(setIsSubmitting, 'Could not update movie.', () =>
        moviesApi.updateMovie(movieId, payload)
      ),
    [runLocked]
  );

  const deleteMovie = useCallback(
    (movieId) =>
      runLocked(
        setIsDeleting,
        'Could not delete movie.',
        () => moviesApi.deleteMovie(movieId),
        undefined
      ),
    [runLocked]
  );

  const addActorToMovie = useCallback(
    (movieId, payload) =>
      runLocked(setIsSubmitting, 'Could not add actor to movie.', () =>
        moviesApi.addActorToMovie(movieId, payload)
      ),
    [runLocked]
  );

  const updateMovieActor = useCallback(
    (movieId, actorId, payload) =>
      runLocked(setIsSubmitting, 'Could not update cast role.', () =>
        moviesApi.updateMovieActor(movieId, actorId, payload)
      ),
    [runLocked]
  );

  const removeActorFromMovie = useCallback(
    (movieId, actorId) =>
      runLocked(setIsSubmitting, 'Could not remove actor from movie.', () =>
        moviesApi.removeActorFromMovie(movieId, actorId)
      ),
    [runLocked]
  );

  const syncMovieCast = useCallback(
    (options) =>
      runLocked(setIsSubmitting, 'Could not update movie cast.', () =>
        executeMovieCastChanges({ ...options, apiClient: moviesApi })
      ),
    [runLocked]
  );

  const retryCastOperations = useCallback(
    (options) =>
      runLocked(setIsSubmitting, 'Could not retry failed cast changes.', () =>
        runMovieCastOperations({ ...options, apiClient: moviesApi })
      ),
    [runLocked]
  );

  return {
    isSubmitting,
    isDeleting,
    error,
    clearError,
    createMovie,
    createMovieWithCast,
    retryActorLinking,
    updateMovie,
    deleteMovie,
    addActorToMovie,
    updateMovieActor,
    removeActorFromMovie,
    syncMovieCast,
    retryCastOperations,
  };
}
