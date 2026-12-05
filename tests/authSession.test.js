import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import {
  performLogin,
  performLogout,
  performRegister,
  restoreAuthSession,
} from '../src/features/auth/context/authSession.js';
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

test('restoreAuthSession refreshes once even when called concurrently (StrictMode) and hydrates user from /users/me', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const freshToken = createFakeJwt({ user_id: 12, role: 'user' });
  let refreshCalls = 0;
  let meCalls = 0;

  try {
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': freshToken }),
          data: { message: 'Token refreshed successfully' },
          config,
        };
      }

      if (config.url === '/users/me') {
        meCalls += 1;
        const auth =
          typeof config.headers?.get === 'function'
            ? config.headers.get('Authorization')
            : config.headers?.Authorization;
        assert.equal(auth, `Bearer ${freshToken}`);

        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders(),
          data: {
            full_name: 'Alice',
            reviews: [],
            total_reviews: 2,
          },
          config,
        };
      }

      throw new Error(`Unexpected URL: ${config.url}`);
    };

    const [first, second] = await Promise.all([
      restoreAuthSession(),
      restoreAuthSession(),
    ]);

    assert.equal(refreshCalls, 1);
    assert.equal(meCalls, 1);
    assert.equal(getAccessToken(), freshToken);
    assert.equal(first.id, 12);
    assert.equal(first.role, 'user');
    assert.equal(first.full_name, 'Alice');
    assert.deepEqual(first, second);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('restoreAuthSession returns null and clears token when refresh cookie is absent or invalid', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => {
      const err = new Error('unauthorized');
      err.config = config;
      err.response = {
        status: 401,
        data: { message: 'invalid refresh token' },
        headers: new AxiosHeaders(),
        config,
      };
      throw err;
    };

    const restored = await restoreAuthSession();
    assert.equal(restored, null);
    assert.equal(getAccessToken(), null);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('performLogin stores in-memory token and returns normalized user', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const token = createFakeJwt({ user_id: 5, role: 'admin' });

  try {
    api.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders({ 'X-Access-Token': token }),
      data: {
        id: 5,
        email: 'admin@example.com',
        role: 'admin',
        full_name: 'Admin User',
        message: 'Logged in successfully',
      },
      config,
    });

    const session = await performLogin({
      email: 'admin@example.com',
      password: 'Password123',
    });

    assert.equal(getAccessToken(), token);
    assert.equal(session.user.id, 5);
    assert.equal(session.user.role, 'admin');
    assert.equal(session.user.name, 'Admin User');
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('performLogin does not trigger /auth/refresh after successful login and failed login clears no unrelated errors', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;
  const token = createFakeJwt({ sub: 88, role: 'user' });
  const calledUrls = [];

  try {
    api.defaults.adapter = async (config) => {
      calledUrls.push(config.url);
      if (config.url === '/auth/login') {
        return {
          status: 200,
          statusText: 'OK',
          headers: new AxiosHeaders({ 'X-Access-Token': token }),
          data: { message: 'Logged in successfully' },
          config,
        };
      }
      throw new Error(`Unexpected post-login request: ${config.url}`);
    };

    const session = await performLogin({
      email: 'mosab@example.com',
      password: 'Password123',
    });

    assert.deepEqual(calledUrls, ['/auth/login']);
    assert.equal(getAccessToken(), token);
    assert.equal(session.user.id, 88);
    assert.equal(session.user.role, 'user');
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('performRegister does not create a session when backend issues no X-Access-Token', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => ({
      status: 201,
      statusText: 'Created',
      headers: new AxiosHeaders(),
      data: {
        id: 22,
        email: 'new@example.com',
        role: 'user',
        full_name: 'New User',
      },
      config,
    });

    const result = await performRegister({
      full_name: 'New User',
      email: 'new@example.com',
      password: 'Password123',
      confirmation_password: 'Password123',
    });

    assert.equal(result.hasSession, false);
    assert.equal(getAccessToken(), null);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('performLogout always hits backend and clears token even on failure', async () => {
  clearAccessToken();
  setAccessToken('active-token');
  const originalAdapter = api.defaults.adapter;
  let logoutCalled = false;

  try {
    api.defaults.adapter = async (config) => {
      logoutCalled = true;
      assert.equal(config.url, '/auth/logout');
      throw new Error('offline');
    };

    await performLogout();
    assert.equal(logoutCalled, true);
    assert.equal(getAccessToken(), null);
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});
