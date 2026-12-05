import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';

export function useMovieCollection(
  fetcher,
  { fallbackError = 'Could not load movies.' } = {}
) {
  const [movies, setMovies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCollection() {
      setIsLoading(true);
      setError('');
      try {
        const result = await fetcher({ signal: controller.signal });
        setMovies(Array.isArray(result) ? result : []);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, fallbackError));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadCollection();
    return () => controller.abort();
  }, [fetcher, fallbackError, refreshTick]);

  return {
    movies,
    isLoading,
    error,
    refetch,
  };
}
