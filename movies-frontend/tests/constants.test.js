import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  ACCESS_TOKEN_HEADER,
  ACTOR_ENDPOINTS,
  API_BASE_URL,
  AUTH_ENDPOINTS,
  MOVIE_CATEGORIES,
  MOVIE_ENDPOINTS,
  REVIEW_ENDPOINTS,
  ROUTES,
  USER_ENDPOINTS,
  WATCHLIST_ENDPOINTS,
  WATCHLIST_STATUS,
} from '../src/shared/utils/constants.js';

test('auth constants match verified Go backend endpoints and header', () => {
  assert.equal(ACCESS_TOKEN_HEADER, 'x-access-token');
  assert.equal(API_BASE_URL, 'http://localhost:8080');
  assert.deepEqual(AUTH_ENDPOINTS, {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    CURRENT_USER: '/users/me',
  });
});

test('feature endpoint constants, watchlist statuses, and movie categories match Go backend', () => {
  assert.equal(MOVIE_ENDPOINTS.HOME, '/home');
  assert.equal(MOVIE_ENDPOINTS.TOP_RATED, '/movies/top-rated');
  assert.equal(MOVIE_ENDPOINTS.UPCOMING, '/movies/upcoming');
  assert.equal(MOVIE_ENDPOINTS.byId(10), '/movies/10');
  assert.equal(MOVIE_ENDPOINTS.searchByTitle('The Matrix'), '/movies/search/The%20Matrix');
  assert.equal(MOVIE_ENDPOINTS.byCategory('Sci-Fi'), '/movies/category/Sci-Fi');
  assert.equal(
    MOVIE_ENDPOINTS.byProducer('A24 Films'),
    '/movies/producer/A24%20Films'
  );
  assert.equal(MOVIE_ENDPOINTS.movieActors(10), '/movies/10/actors');
  assert.equal(
    MOVIE_ENDPOINTS.movieActorById(10, 7),
    '/movies/10/actors/7'
  );

  assert.equal(WATCHLIST_ENDPOINTS.ME, '/users/me/watchlist');
  assert.equal(WATCHLIST_ENDPOINTS.byMovieId(10), '/movies/10/watchlist');
  assert.deepEqual(WATCHLIST_STATUS, {
    LISTED: 'listed',
    WATCHED: 'watched',
  });

  assert.equal(REVIEW_ENDPOINTS.byMovieId(5), '/movies/5/reviews');
  assert.equal(REVIEW_ENDPOINTS.byReviewId(9), '/reviews/9');
  assert.equal(REVIEW_ENDPOINTS.byUserId(3), '/users/3/reviews');

  assert.equal(USER_ENDPOINTS.ME, '/users/me');
  assert.equal(USER_ENDPOINTS.byId(3), '/users/3');

  assert.equal(ACTOR_ENDPOINTS.BASE, '/actors');
  assert.equal(ACTOR_ENDPOINTS.byId(15), '/actors/15');
  assert.equal(ROUTES.ACTORS, '/actors');
  assert.equal(ROUTES.ACTOR_DETAILS, '/actors/:id');
  assert.equal(ROUTES.actorDetails(15), '/actors/15');
  assert.equal(ROUTES.movieDetails(5), '/movies/5');

  assert.equal(MOVIE_CATEGORIES.length, 18);
  assert.ok(MOVIE_CATEGORIES.includes('Family'));
  assert.ok(MOVIE_CATEGORIES.includes('Western'));
});

test('no source file under src/ persists tokens in localStorage or sessionStorage', async () => {
  const srcRoot = path.resolve(process.cwd(), 'src');

  async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await walk(fullPath)));
      } else {
        files.push(fullPath);
      }
    }
    return files;
  }

  const allFiles = await walk(srcRoot);
  for (const file of allFiles) {
    const content = await fs.readFile(file, 'utf8');
    assert.equal(
      /localStorage|sessionStorage|movies_access_token|movies_user/.test(content),
      false,
      `Found persistent storage reference in ${file}`
    );
  }
});
