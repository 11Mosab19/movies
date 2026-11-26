import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { useAuth } from '../../auth/hooks/useAuth.js';
import { watchlistApi } from '../api/watchlistApi.js';

function resolveMovieId(entry) {
  return entry?.movie?.id ?? entry?.movie?._id ?? entry?.movieId ?? entry?.id;
}

export function useWatchlist() {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(isAuthenticated);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setError('');
    setRefreshTick((tick) => tick + 1);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadWatchlist() {
      try {
        const list = await watchlistApi.getWatchlist({
          signal: controller.signal,
        });
        setItems(list);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load your watchlist.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadWatchlist();
    return () => controller.abort();
  }, [isAuthenticated, refreshTick]);

  const visibleItems = useMemo(
    () => (isAuthenticated ? items : []),
    [isAuthenticated, items]
  );

  const isInWatchlist = useCallback(
    (movieId) =>
      visibleItems.some(
        (entry) => String(resolveMovieId(entry)) === String(movieId)
      ),
    [visibleItems]
  );

  const toggleWatchlist = useCallback(
    async (movieId) => {
      if (isInWatchlist(movieId)) {
        await watchlistApi.removeFromWatchlist(movieId);
        setItems((prev) =>
          prev.filter(
            (entry) => String(resolveMovieId(entry)) !== String(movieId)
          )
        );
        return false;
      }

      const added = await watchlistApi.addToWatchlist(movieId);
      setItems((prev) => [added, ...prev]);
      return true;
    },
    [isInWatchlist]
  );

  const updateItemStatus = useCallback(async (movieId, status) => {
    const updated = await watchlistApi.updateStatus(movieId, status);
    setItems((prev) =>
      prev.map((entry) =>
        String(resolveMovieId(entry)) === String(movieId)
          ? { ...entry, ...updated, status }
          : entry
      )
    );
  }, []);

  const removeItem = useCallback(async (movieId) => {
    await watchlistApi.removeFromWatchlist(movieId);
    setItems((prev) =>
      prev.filter((entry) => String(resolveMovieId(entry)) !== String(movieId))
    );
  }, []);

  return {
    items: visibleItems,
    isLoading: isAuthenticated ? isLoading : false,
    error: isAuthenticated ? error : '',
    refetch,
    isInWatchlist,
    toggleWatchlist,
    updateItemStatus,
    removeItem,
  };
}
