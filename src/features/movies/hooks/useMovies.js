import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { moviesApi } from '../api/moviesApi.js';

export function useMovies({
  search = '',
  genre = '',
  sort = 'newest',
  page = 1,
  limit = 20,
} = {}) {
  const [movies, setMovies] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 1,
  });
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
          { search, genre, sort, page, limit },
          { signal: controller.signal }
        );
        setMovies(result.items);
        setPagination({
          total: result.total,
          page: result.page,
          totalPages: result.totalPages,
        });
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
  }, [search, genre, sort, page, limit, refreshTick]);

  return {
    movies,
    pagination,
    isLoading,
    error,
    refetch,
  };
}
