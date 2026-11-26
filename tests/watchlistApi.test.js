import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import { watchlistApi } from '../src/features/watchlist/api/watchlistApi.js';
import api from '../src/services/axios.js';
import { WATCHLIST_STATUS } from '../src/shared/utils/constants.js';
import {
  clearAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

test('watchlistApi uses verified backend paths, status values, and handles empty and 204 responses', async () => {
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

      if (config.method === 'get' && config.url === '/users/me/watchlist') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: [
            {
              movie_id: 12,
              title: 'Inception',
              poster_url: 'https://img.example/12.jpg',
              set_at: '2026-11-26T10:00:00Z',
              status: WATCHLIST_STATUS.LISTED,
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

    const items = await watchlistApi.getWatchlist();
    assert.equal(items.length, 1);
    assert.equal(items[0].movie_id, 12);
    assert.equal(items[0].status, 'listed');

    await watchlistApi.addToWatchlist(15);
    await watchlistApi.updateStatus(15, WATCHLIST_STATUS.WATCHED);
    await watchlistApi.removeFromWatchlist(15);

    assert.deepEqual(calls, [
      { method: 'get', url: '/users/me/watchlist', data: undefined },
      { method: 'post', url: '/movies/15/watchlist', data: undefined },
      {
        method: 'patch',
        url: '/movies/15/watchlist',
        data: { status: 'watched' },
      },
      { method: 'delete', url: '/movies/15/watchlist', data: undefined },
    ]);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('watchlistApi handles empty watchlist array cleanly', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      data: [],
      config,
    });

    const items = await watchlistApi.getWatchlist();
    assert.deepEqual(items, []);
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});
