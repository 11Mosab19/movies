import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import { authApi, normalizeUser } from '../src/features/auth/api/authApi.js';
import api from '../src/services/axios.js';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

function createFakeJwt(claims) {
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
}

test('authApi.login reads access token strictly from X-Access-Token header', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const headerToken = createFakeJwt({ user_id: 42, role: 'user' });

  try {
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/auth/login');
      assert.equal(config.method, 'post');
      assert.equal(config.withCredentials, true);

      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders({ 'X-Access-Token': headerToken }),
        data: {
          id: 42,
          email: 'alice@example.com',
          role: 'user',
          full_name: 'Alice',
          message: 'Logged in successfully',
          token: 'ignored-body-token',
        },
        config,
      };
    };

    const result = await authApi.login({
      email: 'alice@example.com',
      password: 'Password123',
    });

    assert.equal(result.accessToken, headerToken);
    assert.equal(getAccessToken(), headerToken);
    assert.equal(result.user.id, 42);
    assert.equal(result.user.full_name, 'Alice');
    assert.equal(result.user.name, 'Alice');
    assert.equal(result.user.role, 'user');
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('authApi.register sends backend DTO fields and does not assume a session when no token header is returned', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    let sentBody = null;
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/auth/register');
      sentBody = JSON.parse(config.data);
      return {
        status: 201,
        statusText: 'Created',
        headers: new AxiosHeaders(),
        data: {
          id: 10,
          email: 'alice@example.com',
          role: 'user',
          full_name: 'Alice',
        },
        config,
      };
    };

    const result = await authApi.register({
      full_name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
      confirmation_password: 'Password123',
    });

    assert.deepEqual(sentBody, {
      email: 'alice@example.com',
      password: 'Password123',
      confirmation_password: 'Password123',
      full_name: 'Alice',
    });
    assert.equal(result.hasSession, false);
    assert.equal(result.accessToken, null);
    assert.equal(getAccessToken(), null);
    assert.equal(result.user.id, 10);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('authApi.refresh posts withCredentials and empty body, and extracts X-Access-Token', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const refreshedToken = createFakeJwt({ user_id: 7, role: 'admin' });

  try {
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/auth/refresh');
      assert.equal(config.method, 'post');
      assert.equal(config.withCredentials, true);
      assert.equal(config.data, undefined);

      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders({ 'x-access-token': refreshedToken }),
        data: { message: 'Token refreshed successfully' },
        config,
      };
    };

    const result = await authApi.refresh();
    assert.equal(result.accessToken, refreshedToken);
    assert.equal(getAccessToken(), refreshedToken);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('authApi.getCurrentUser calls /users/me and merges JWT user_id and role claims', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const token = createFakeJwt({ user_id: 99, role: 'admin' });
  setAccessToken(token);

  try {
    api.defaults.adapter = async (config) => {
      assert.equal(config.url, '/users/me');
      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          full_name: 'Nadia Hassan',
          reviews: [],
          total_reviews: 0,
        },
        config,
      };
    };

    const user = await authApi.getCurrentUser();
    assert.equal(user.id, 99);
    assert.equal(user.role, 'admin');
    assert.equal(user.full_name, 'Nadia Hassan');
    assert.equal(user.name, 'Nadia Hassan');
    assert.equal(user.total_reviews, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('authApi.logout always sends POST /auth/logout even with no access token and clears memory on error', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    let calledLogout = false;
    api.defaults.adapter = async (config) => {
      calledLogout = true;
      assert.equal(config.url, '/auth/logout');
      assert.equal(config.withCredentials, true);
      const error = new Error('network error');
      error.config = config;
      throw error;
    };

    setAccessToken('stale-token');
    await assert.rejects(() => authApi.logout());
    assert.equal(calledLogout, true);
    assert.equal(getAccessToken(), null);

    calledLogout = false;
    api.defaults.adapter = async (config) => {
      calledLogout = true;
      assert.equal(config.url, '/auth/logout');
      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: { message: 'Logged out successfully' },
        config,
      };
    };

    await authApi.logout();
    assert.equal(calledLogout, true);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('normalizeUser resolves id from user_id, id, or sub JWT claims', () => {
  const withSub = normalizeUser({}, createFakeJwt({ sub: 77, role: 'user' }));
  assert.equal(withSub.id, 77);
  assert.equal(withSub.role, 'user');

  const withId = normalizeUser({}, createFakeJwt({ id: 55, role: 'admin' }));
  assert.equal(withId.id, 55);
  assert.equal(withId.role, 'admin');
});
