import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import api from '../src/services/axios.js';
import { AUTH_EVENTS } from '../src/shared/utils/constants.js';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

function createHttpError(status, message, config) {
  const error = new Error(`Request failed with status ${status}`);
  error.config = config;
  error.response = {
    status,
    data: { message },
    headers: new AxiosHeaders(),
    config,
  };
  return error;
}

function setupMockWindowEvents() {
  const previousWindow = globalThis.window;
  const previousCustomEvent = globalThis.CustomEvent;
  const dispatchedEvents = [];

  class FakeCustomEvent {
    constructor(type) {
      this.type = type;
    }
  }

  globalThis.CustomEvent = FakeCustomEvent;
  globalThis.window = {
    dispatchEvent(event) {
      dispatchedEvents.push(event.type);
    },
  };

  return {
    dispatchedEvents,
    restore() {
      globalThis.window = previousWindow;
      globalThis.CustomEvent = previousCustomEvent;
    },
  };
}

test('401 on protected endpoint refreshes once and retries original request with new token', async () => {
  clearAccessToken();
  setAccessToken('expired-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCount = 0;
  let meCallCount = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCount += 1;
        assert.equal(config.withCredentials, true);
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': 'fresh-token' }),
          data: { message: 'Token refreshed successfully' },
          config,
        };
      }

      if (config.url === '/users/me') {
        meCallCount += 1;
        const auth =
          typeof config.headers?.get === 'function'
            ? config.headers.get('Authorization')
            : config.headers?.Authorization;

        if (auth === 'Bearer expired-token') {
          throw createHttpError(401, 'not allowed', config);
        }

        assert.equal(auth, 'Bearer fresh-token');
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: { full_name: 'Alice', reviews: [], total_reviews: 0 },
          config,
        };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    };

    const response = await api.get('/users/me');
    assert.equal(response.data.full_name, 'Alice');
    assert.equal(refreshCount, 1);
    assert.equal(meCallCount, 2);
    assert.equal(getAccessToken(), 'fresh-token');
    assert.equal(mockEnv.dispatchedEvents.length, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('concurrent 401 responses share a single-flight refresh and all retry with the new token', async () => {
  clearAccessToken();
  setAccessToken('stale-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': 'shared-fresh-token' }),
          data: { message: 'Token refreshed successfully' },
          config,
        };
      }

      const auth =
        typeof config.headers?.get === 'function'
          ? config.headers.get('Authorization')
          : config.headers?.Authorization;

      if (auth === 'Bearer stale-token') {
        throw createHttpError(401, 'not allowed', config);
      }

      assert.equal(auth, 'Bearer shared-fresh-token');
      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: { path: config.url },
        config,
      };
    };

    const results = await Promise.all([
      api.get('/users/me'),
      api.get('/users/me/watchlist'),
      api.get('/movies/1/reviews'),
    ]);

    assert.equal(refreshCalls, 1);
    assert.deepEqual(
      results.map((r) => r.data.path),
      ['/users/me', '/users/me/watchlist', '/movies/1/reviews']
    );
    assert.equal(getAccessToken(), 'shared-fresh-token');
    assert.equal(mockEnv.dispatchedEvents.length, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('failed refresh clears access token, emits one unauthorized event, rejects concurrent callers, and never loops', async () => {
  clearAccessToken();
  setAccessToken('stale-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        throw createHttpError(401, 'refresh token reuse detected', config);
      }
      throw createHttpError(401, 'not allowed', config);
    };

    const settled = await Promise.allSettled([
      api.get('/users/me'),
      api.get('/users/me/watchlist'),
    ]);

    assert.equal(refreshCalls, 1);
    assert.equal(settled.every((item) => item.status === 'rejected'), true);
    assert.equal(getAccessToken(), null);
    assert.deepEqual(mockEnv.dispatchedEvents, [AUTH_EVENTS.UNAUTHORIZED]);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('retried request returning 401 does not trigger another refresh loop', async () => {
  clearAccessToken();
  setAccessToken('old-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCalls = 0;
  let protectedCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': 'still-rejected-token' }),
          data: { message: 'Token refreshed successfully' },
          config,
        };
      }
      protectedCalls += 1;
      throw createHttpError(401, 'not allowed', config);
    };

    await assert.rejects(() => api.get('/users/me'));
    assert.equal(refreshCalls, 1);
    assert.equal(protectedCalls, 2);
    assert.equal(getAccessToken(), null);
    assert.deepEqual(mockEnv.dispatchedEvents, [AUTH_EVENTS.UNAUTHORIZED]);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('401 on login, register, refresh, or logout does not trigger automatic refresh', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
      }
      throw createHttpError(401, 'invalid email or password', config);
    };

    await assert.rejects(() =>
      api.post('/auth/login', { email: 'a@b.com', password: 'wrong' })
    );
    await assert.rejects(() => api.post('/auth/register', {}));
    await assert.rejects(() => api.post('/auth/logout'));

    assert.equal(refreshCalls, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('cancelled requests do not trigger refresh or clear access token', async () => {
  clearAccessToken();
  setAccessToken('valid-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();
  let refreshCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
      }
      const err = new Error('canceled');
      err.name = 'CanceledError';
      err.code = 'ERR_CANCELED';
      err.config = config;
      throw err;
    };

    await assert.rejects(() => api.get('/users/me'));
    assert.equal(refreshCalls, 0);
    assert.equal(getAccessToken(), 'valid-token');
    assert.equal(mockEnv.dispatchedEvents.length, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});

test('stale refresh failure during newer login does not clear the new login access token or dispatch unauthorized', async () => {
  clearAccessToken();
  setAccessToken('old-stale-token');

  const originalAdapter = api.defaults.adapter;
  const mockEnv = setupMockWindowEvents();

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        await new Promise((resolve) => setTimeout(resolve, 25));
        throw createHttpError(401, 'stale refresh failed', config);
      }
      if (config.url === '/auth/login') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': 'brand-new-login-token' }),
          data: { id: 1, full_name: 'Mosab', email: 'mosab@example.com' },
          config,
        };
      }
      throw createHttpError(401, 'not allowed', config);
    };

    const oldProtectedRequest = api.get('/users/me').catch((err) => err);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const loginRes = await api.post('/auth/login', {
      email: 'mosab@example.com',
      password: 'Password123',
    });

    assert.equal(loginRes.status, 200);
    assert.equal(getAccessToken(), 'brand-new-login-token');

    await oldProtectedRequest;

    assert.equal(getAccessToken(), 'brand-new-login-token');
    assert.equal(mockEnv.dispatchedEvents.length, 0);
  } finally {
    api.defaults.adapter = originalAdapter;
    mockEnv.restore();
    clearAccessToken();
  }
});
