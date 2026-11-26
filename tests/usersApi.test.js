import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import { usersApi } from '../src/features/users/api/usersApi.js';
import api from '../src/services/axios.js';
import {
  clearAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

test('usersApi uses /users/me endpoints, aligns update payloads, and handles 204 No Content', async () => {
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

      if (config.method === 'get' && config.url === '/users/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            full_name: 'Alice',
            total_reviews: 1,
            reviews: [
              {
                id: 3,
                rating: 9,
                review: 'Masterpiece',
                movie_url: 'https://img.example/1.jpg',
                movie_name: 'Inception',
              },
            ],
          },
          config,
        };
      }

      if (config.method === 'get' && config.url === '/users/7') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            full_name: 'Public User',
            total_reviews: 0,
            reviews: [],
          },
          config,
        };
      }

      if (config.method === 'patch' || config.method === 'delete') {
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

    const profile = await usersApi.getProfile();
    assert.equal(profile.full_name, 'Alice');
    assert.equal(profile.total_reviews, 1);
    assert.equal(profile.reviews[0].id, 3);
    assert.equal('email' in profile, false);

    const updateRes = await usersApi.updateProfile({
      full_name: 'Alice Updated',
      email: 'alice.new@example.com',
    });
    assert.equal(updateRes, undefined);

    const pwdRes = await usersApi.changePassword({
      old_password: 'OldPassword123',
      new_password: 'NewPassword123',
    });
    assert.equal(pwdRes, undefined);

    const delRes = await usersApi.deleteAccount('NewPassword123');
    assert.equal(delRes, undefined);

    const publicUser = await usersApi.getUserById(7);
    assert.equal(publicUser.full_name, 'Public User');

    assert.deepEqual(calls, [
      { method: 'get', url: '/users/me', data: undefined },
      {
        method: 'patch',
        url: '/users/me',
        data: {
          full_name: 'Alice Updated',
          email: 'alice.new@example.com',
        },
      },
      {
        method: 'patch',
        url: '/users/me',
        data: {
          old_password: 'OldPassword123',
          new_password: 'NewPassword123',
        },
      },
      {
        method: 'delete',
        url: '/users/me',
        data: { password: 'NewPassword123' },
      },
      { method: 'get', url: '/users/7', data: undefined },
    ]);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});
