import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { moviesApi } from '../api/moviesApi.js';

export function useMovieDetails(movieId) {
  const [movie, setMovie] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(movieId));
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!movieId) return undefined;
    const controller = new AbortController();

    async function loadMovie() {
      setIsLoading(true);
      setError('');
      try {
        const item = await moviesApi.getMovieById(movieId, {
          signal: controller.signal,
        });
        setMovie(item);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load movie details.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadMovie();
    return () => controller.abort();
  }, [movieId, refreshTick]);

  return {
    movie,
    setMovie,
    isLoading,
    error,
    refetch,
  };
}
