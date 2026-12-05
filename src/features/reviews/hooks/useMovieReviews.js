import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { reviewsApi } from '../api/reviewsApi.js';

export function useMovieReviews(movieId, { onMutated = null } = {}) {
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
      setIsLoading(true);
      setError('');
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
      await reviewsApi.createReview(movieId, payload);
      const updatedList = await reviewsApi.getMovieReviews(movieId);
      setReviews(updatedList);
      onMutated?.();
    },
    [movieId, onMutated]
  );

  const editReview = useCallback(
    async (reviewId, payload) => {
      await reviewsApi.updateReview(reviewId, payload);
      const updatedList = await reviewsApi.getMovieReviews(movieId);
      setReviews(updatedList);
      onMutated?.();
    },
    [movieId, onMutated]
  );

  const removeReview = useCallback(
    async (reviewId) => {
      await reviewsApi.deleteReview(reviewId);
      const updatedList = await reviewsApi.getMovieReviews(movieId);
      setReviews(updatedList);
      onMutated?.();
    },
    [movieId, onMutated]
  );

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
