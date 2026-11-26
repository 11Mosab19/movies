import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { reviewsApi } from '../api/reviewsApi.js';

export function useMovieReviews(movieId) {
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(movieId));
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setError('');
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!movieId) return undefined;
    const controller = new AbortController();

    async function loadReviews() {
      try {
        const items = await reviewsApi.getMovieReviews(movieId, {
          signal: controller.signal,
        });
        setReviews(items);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load reviews.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadReviews();
    return () => controller.abort();
  }, [movieId, refreshTick]);

  const addReview = useCallback(
    async (payload) => {
      const created = await reviewsApi.createReview(movieId, payload);
      setReviews((prev) => [created, ...prev]);
      return created;
    },
    [movieId]
  );

  const editReview = useCallback(async (reviewId, payload) => {
    const updated = await reviewsApi.updateReview(reviewId, payload);
    setReviews((prev) =>
      prev.map((item) =>
        (item.id ?? item._id) === reviewId ? { ...item, ...updated } : item
      )
    );
    return updated;
  }, []);

  const removeReview = useCallback(async (reviewId) => {
    await reviewsApi.deleteReview(reviewId);
    setReviews((prev) =>
      prev.filter((item) => (item.id ?? item._id) !== reviewId)
    );
  }, []);

  return {
    reviews,
    isLoading,
    error,
    refetch,
    addReview,
    editReview,
    removeReview,
  };
}
