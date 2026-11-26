import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import {
  DEFAULT_MOVIES_LIMIT,
  DEFAULT_MOVIES_PAGE,
  moviesApi,
} from '../api/moviesApi.js';

const INITIAL_PAGINATION = {
  page: DEFAULT_MOVIES_PAGE,
  limit: DEFAULT_MOVIES_LIMIT,
  total: 0,
  total_pages: 0,
};

export function useMovies({
  search = '',
  category = '',
  page = DEFAULT_MOVIES_PAGE,
  limit = DEFAULT_MOVIES_LIMIT,
} = {}) {
  const [movies, setMovies] = useState([]);
  const [pagination, setPagination] = useState(INITIAL_PAGINATION);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMovies() {
      setIsLoading(true);
      setError('');
      try {
        const result = await moviesApi.getMovies(
          { search, category, page, limit },
          { signal: controller.signal }
        );
        setMovies(result.movies);
        setPagination(result.pagination);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load movies.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadMovies();
    return () => controller.abort();
  }, [search, category, page, limit, refreshTick]);

  return {
    movies,
    pagination,
    isLoading,
    error,
    refetch,
  };
}
