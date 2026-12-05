import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { moviesApi } from '../api/moviesApi.js';

const EMPTY_HOME = {
  popular_movies: [],
  top_rated_movies: [],
  upcoming_movies: [],
  categories: [],
};

export function useHome() {
  const [home, setHome] = useState(EMPTY_HOME);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHome() {
      setIsLoading(true);
      setError('');
      try {
        const result = await moviesApi.getHome({ signal: controller.signal });
        setHome(result);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load home catalog.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadHome();
    return () => controller.abort();
  }, [refreshTick]);

  return {
    home,
    isLoading,
    error,
    refetch,
  };
}
