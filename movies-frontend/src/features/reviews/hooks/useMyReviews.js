import axios from 'axios';
import { useCallback, useContext, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { usersApi } from '../../users/api/usersApi.js';
import { isReviewOwner, reviewsApi } from '../api/reviewsApi.js';

export async function loadMyReviews({
  signal,
  currentUser = null,
  profileApi = usersApi,
  reviewApi = reviewsApi,
} = {}) {
  const profile = await profileApi.getProfile({ signal });
  const baseReviews = Array.isArray(profile?.reviews) ? profile.reviews : [];

  if (baseReviews.length === 0) {
    return [];
  }

  const enriched = await Promise.all(
    baseReviews.map(async (item) => {
      const baseEntry = {
        id: item.id ?? null,
        movie_id: item.movie_id ?? null,
        movie_title: item.movie_name ?? '',
        poster_url: item.movie_url ?? '',
        rating: Number(item.rating ?? 0),
        review: item.review ?? '',
        created_at: item.created_at ?? null,
        updated_at: item.updated_at ?? null,
      };

      const needsDetails =
        baseEntry.id !== null &&
        baseEntry.id !== undefined &&
        (!baseEntry.movie_id || !baseEntry.created_at);

      if (!needsDetails) {
        return baseEntry;
      }

      try {
        const detail = await reviewApi.getReviewById(baseEntry.id, { signal });
        if (!detail) return baseEntry;

        if (
          currentUser?.id &&
          detail.user_id !== null &&
          detail.user_id !== undefined &&
          !isReviewOwner(detail, currentUser)
        ) {
          return null;
        }

        return {
          ...baseEntry,
          movie_id: detail.movie_id ?? baseEntry.movie_id,
          movie_title: detail.movie_title || baseEntry.movie_title,
          poster_url: detail.poster_url || baseEntry.poster_url,
          rating: Number(detail.user_rating ?? baseEntry.rating),
          review: detail.review || baseEntry.review,
          created_at: detail.created_at ?? baseEntry.created_at,
          updated_at: detail.updated_at ?? baseEntry.updated_at,
        };
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') {
          throw err;
        }
        return baseEntry;
      }
    })
  );

  return enriched.filter(Boolean);
}

export function useMyReviews() {
  const auth = useContext(AuthContext);
  const currentUser = auth?.user ?? null;
  const isAuthenticated = Boolean(auth?.isAuthenticated);

  const [reviews, setReviews] = useState([]);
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

    async function fetchReviews() {
      setIsLoading(true);
      setError('');
      try {
        const items = await loadMyReviews({
          signal: controller.signal,
          currentUser,
        });
        setReviews(items);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load your reviews.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchReviews();
    return () => controller.abort();
  }, [isAuthenticated, currentUser, refreshTick]);

  const editReview = useCallback(
    async (reviewId, payload) => {
      await reviewsApi.updateReview(reviewId, payload);
      const refreshed = await loadMyReviews({ currentUser });
      setReviews(refreshed);
    },
    [currentUser]
  );

  const removeReview = useCallback(
    async (reviewId) => {
      await reviewsApi.deleteReview(reviewId);
      const refreshed = await loadMyReviews({ currentUser });
      setReviews(refreshed);
    },
    [currentUser]
  );

  return {
    reviews: isAuthenticated ? reviews : [],
    isLoading: isAuthenticated ? isLoading : false,
    error: isAuthenticated ? error : '',
    refetch,
    editReview,
    removeReview,
  };
}
