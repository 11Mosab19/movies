import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import {
  isReviewOwner,
  reviewsApi,
} from '../src/features/reviews/api/reviewsApi.js';
import api from '../src/services/axios.js';
import {
  clearAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

test('reviewsApi consumes top-level array with id and user_id, preserves 0-10 ratings, and supports full CRUD', async () => {
  clearAccessToken();
  setAccessToken('valid-token');
  const originalAdapter = api.defaults.adapter;
  const calls = [];

  try {
    api.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        data: config.data ? JSON.parse(config.data) : undefined,
      });

      if (config.method === 'get' && config.url === '/movies/5/reviews') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: [
            {
              id: 15,
              user_id: 7,
              user_name: 'John',
              rating: 8.5,
              review: 'Great movie!',
            },
            {
              id: 16,
              user_id: 9,
              user_name: 'Sara',
              rating: 0,
              review: 'Not for me',
            },
          ],
          config,
        };
      }

      if (config.method === 'get' && config.url === '/reviews/15') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            review_id: 15,
            movie_id: 5,
            user_id: 7,
            user_name: 'John',
            movie_title: 'Inception',
            imdb_rating: null,
            user_rating: 8.5,
            poster_url: 'https://img.example/5.jpg',
            review: 'Great movie!',
            created_at: '2026-11-26T10:00:00Z',
            updated_at: '2026-11-26T10:00:00Z',
          },
          config,
        };
      }

      if (config.method === 'get' && config.url === '/users/7/reviews') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: [
            {
              review: 'Great movie!',
              rating: 8.5,
              movie_title: 'Inception',
              poster_url: 'https://img.example/5.jpg',
            },
          ],
          config,
        };
      }

      if (config.method === 'post') {
        return {
          status: 201,
          statusText: 'Created',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'patch') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      if (config.method === 'delete') {
        return {
          status: 204,
          statusText: 'No Content',
          headers: new AxiosHeaders(),
          data: '',
          config,
        };
      }

      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    const movieReviews = await reviewsApi.getMovieReviews(5);
    assert.deepEqual(movieReviews, [
      {
        id: 15,
        user_id: 7,
        user_name: 'John',
        rating: 8.5,
        review: 'Great movie!',
      },
      {
        id: 16,
        user_id: 9,
        user_name: 'Sara',
        rating: 0,
        review: 'Not for me',
      },
    ]);

    const detailed = await reviewsApi.getReviewById(15);
    assert.equal(detailed.review_id, 15);
    assert.equal(detailed.imdb_rating, null);

    const userReviews = await reviewsApi.getUserReviews(7);
    assert.equal(userReviews[0].movie_title, 'Inception');

    await reviewsApi.createReview(5, { rating: 0, review: 'Zero rating test' });
    await reviewsApi.updateReview(movieReviews[0].id, {
      rating: 9.5,
      review: 'Updated review',
    });
    await reviewsApi.deleteReview(movieReviews[0].id);

    assert.deepEqual(calls.slice(3), [
      {
        method: 'post',
        url: '/movies/5/reviews',
        data: { rating: 0, review: 'Zero rating test' },
      },
      {
        method: 'patch',
        url: '/reviews/15',
        data: { rating: 9.5, review: 'Updated review' },
      },
      {
        method: 'delete',
        url: '/reviews/15',
        data: undefined,
      },
    ]);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('isReviewOwner resolves ownership strictly via user_id regardless of movie title or duplicate names', () => {
  const reviewByUser7 = {
    id: 15,
    user_id: 7,
    user_name: 'John',
    rating: 8.5,
    review: 'Great movie!',
  };
  const reviewByUser8 = {
    id: 22,
    user_id: 8,
    user_name: 'John',
    rating: 8.5,
    review: 'Great movie!',
  };

  assert.equal(isReviewOwner(reviewByUser7, { id: 7 }), true);
  assert.equal(isReviewOwner(reviewByUser7, { id: '7' }), true);
  assert.equal(isReviewOwner(reviewByUser8, { id: 7 }), false);
  assert.equal(isReviewOwner(reviewByUser7, null), false);
  assert.equal(isReviewOwner(reviewByUser7, {}), false);
  assert.equal(isReviewOwner({ id: 99 }, { id: 7 }), false);
});
