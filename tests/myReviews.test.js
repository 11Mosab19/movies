import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
} from 'react-router-dom';
import { createServer } from 'vite';
import { loadMyReviews } from '../src/features/reviews/hooks/useMyReviews.js';
import api from '../src/services/axios.js';
import {
  clearAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

function createAuthWrap({ AuthContext, ThemeProvider, user = null }) {
  return function wrap(node) {
    return React.createElement(
      ThemeProvider,
      { initialTheme: 'dark' },
      React.createElement(
        AuthContext.Provider,
        {
          value: {
            user,
            isAuthenticated: Boolean(user),
            isInitializing: false,
            login: async () => ({ user }),
            register: async () => ({ hasSession: false }),
            logout: async () => {},
            updateUserState: () => {},
          },
        },
        node
      )
    );
  };
}

test('loadMyReviews retrieves user reviews via GET /users/me, enriches movie_id/date via GET /reviews/:id, and preserves ownership & fallbacks', async () => {
  clearAccessToken();
  setAccessToken('valid-token');
  const originalAdapter = api.defaults.adapter;

  try {
    const requestedUrls = [];
    api.defaults.adapter = async (config) => {
      requestedUrls.push(config.url);

      if (config.url === '/users/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            full_name: 'Mosab Mohamed',
            total_reviews: 2,
            reviews: [
              {
                id: 15,
                rating: 9,
                review: 'Masterpiece.',
                movie_url: 'https://img.example/inception.jpg',
                movie_name: 'Inception',
              },
              {
                id: 16,
                rating: 0,
                review: 'Not for me.',
                movie_url: '',
                movie_name: 'Fallback Film',
              },
            ],
          },
          config,
        };
      }

      if (config.url === '/reviews/15') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            review_id: 15,
            movie_id: 5,
            user_id: 7,
            user_name: 'Mosab Mohamed',
            movie_title: 'Inception',
            imdb_rating: 8.8,
            user_rating: 9,
            poster_url: 'https://img.example/inception-hq.jpg',
            review: 'Masterpiece.',
            created_at: '2026-11-26T10:00:00Z',
            updated_at: '2026-11-26T10:00:00Z',
          },
          config,
        };
      }

      if (config.url === '/reviews/16') {
        const err = new Error('not found');
        err.config = config;
        err.response = { status: 404, data: { message: 'not found' }, config };
        throw err;
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    };

    const items = await loadMyReviews({ currentUser: { id: 7 } });
    assert.deepEqual(requestedUrls, ['/users/me', '/reviews/15', '/reviews/16']);
    assert.equal(items.length, 2);

    assert.equal(items[0].id, 15);
    assert.equal(items[0].movie_id, 5);
    assert.equal(items[0].movie_title, 'Inception');
    assert.equal(items[0].poster_url, 'https://img.example/inception-hq.jpg');
    assert.equal(items[0].rating, 9);
    assert.equal(items[0].created_at, '2026-11-26T10:00:00Z');

    // Graceful fallback if detail fetch fails
    assert.equal(items[1].id, 16);
    assert.equal(items[1].movie_id, null);
    assert.equal(items[1].movie_title, 'Fallback Film');
    assert.equal(items[1].rating, 0);

    // Ownership guard excludes mismatched user_id when detail returns another owner
    const mismatched = await loadMyReviews({ currentUser: { id: 999 } });
    assert.equal(mismatched.length, 1);
    assert.equal(mismatched[0].id, 16);

    // Profile fetch error propagates cleanly
    api.defaults.adapter = async (config) => {
      const err = new Error('Unauthorized');
      err.config = config;
      err.response = {
        status: 401,
        data: { message: 'authentication required' },
        headers: new AxiosHeaders(),
        config,
      };
      throw err;
    };

    await assert.rejects(() => loadMyReviews({ currentUser: { id: 7 } }));
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('MyReviewsContent and /my-reviews route handle auth protection, Sidebar active state, loading, empty, error, and movie links', async () => {
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [
      { appRoutes },
      { AuthContext },
      { ThemeProvider },
      { MyReviewsContent },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/app/routes.jsx'),
      vite.ssrLoadModule('/src/features/auth/context/AuthContext.js'),
      vite.ssrLoadModule('/src/shared/context/ThemeProvider.jsx'),
      vite.ssrLoadModule('/src/features/reviews/pages/MyReviewsPage.jsx'),
    ]);

    const loggedInUser = { id: 7, full_name: 'Mosab Mohamed', role: 'user' };

    // 1. Unauthenticated access to /my-reviews is protected (does not render My Reviews heading)
    const guestRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/my-reviews'],
    });
    const guestHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: null })(
        React.createElement(RouterProvider, { router: guestRouter })
      )
    );
    assert.equal(/>My Reviews<\/h1>/.test(guestHtml), false);

    // 2. Authenticated access to /my-reviews renders page and highlights My Reviews in Sidebar
    const authedRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/my-reviews'],
    });
    const authedHtml = renderToStaticMarkup(
      createAuthWrap({ AuthContext, ThemeProvider, user: loggedInUser })(
        React.createElement(RouterProvider, { router: authedRouter })
      )
    );
    assert.match(authedHtml, />My Reviews<\/h1>/);
    assert.match(
      authedHtml,
      /<a(?=[^>]*aria-current="page")(?=[^>]*href="\/my-reviews")[^>]*>[\s\S]*?>My Reviews<\/span><\/a>/
    );
    assert.match(authedHtml, /href="\/actors"/);

    // 3. Loading, error, empty, and populated states in MyReviewsContent
    const loadingHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MyReviewsContent, { isLoading: true })
      )
    );
    assert.match(loadingHtml, /Loading your reviews…/);

    const errorHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MyReviewsContent, {
          error: 'Could not reach server',
          onRetry: () => {},
        })
      )
    );
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Could not load your reviews/);
    assert.match(errorHtml, /Could not reach server/);
    assert.match(errorHtml, />Try again</);

    const emptyHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MyReviewsContent, { reviews: [] })
      )
    );
    assert.match(emptyHtml, /No reviews yet/);
    assert.match(emptyHtml, /href="\/movies"/);

    const populatedHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MyReviewsContent, {
          reviews: [
            {
              id: 15,
              movie_id: 5,
              movie_title: 'Inception',
              poster_url: 'https://img.example/5.jpg',
              rating: 9.5,
              review: 'Great pacing and score.',
              created_at: '2026-11-26T10:00:00Z',
              updated_at: '2026-11-27T10:00:00Z',
            },
            {
              id: 16,
              movie_id: null,
              movie_title: 'Dune',
              poster_url: '',
              rating: 0,
              review: 'Zero rating preserved.',
              created_at: null,
            },
          ],
          onEdit: async () => {},
          onDelete: async () => {},
        })
      )
    );
    assert.match(populatedHtml, /2 reviews/);
    assert.match(populatedHtml, /href="\/movies\/5"/);
    assert.match(populatedHtml, />Inception</);
    assert.match(populatedHtml, />9\.5</);
    assert.match(populatedHtml, /Reviewed on Nov 26, 2026 \(Updated Nov 27, 2026\)/);
    assert.match(populatedHtml, /Great pacing and score\./);
    assert.match(populatedHtml, /href="\/movies\?search=Dune"/);
    assert.match(populatedHtml, />0\.0</);
    assert.match(populatedHtml, />Edit</);
    assert.match(populatedHtml, />Delete</);
  } finally {
    await vite.close();
  }
});
