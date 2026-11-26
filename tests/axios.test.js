import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import api, { extractAccessTokenFromHeaders } from '../src/services/axios.js';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

test('axios instance enables withCredentials for HttpOnly refresh cookies', () => {
  assert.equal(api.defaults.withCredentials, true);
});

test('extractAccessTokenFromHeaders handles AxiosHeaders and mixed-case plain objects', () => {
  const axiosHeaders = new AxiosHeaders({ 'X-Access-Token': '  token-123  ' });
  assert.equal(extractAccessTokenFromHeaders(axiosHeaders), 'token-123');

  assert.equal(
    extractAccessTokenFromHeaders({ 'X-Access-Token': 'token-abc' }),
    'token-abc'
  );
  assert.equal(
    extractAccessTokenFromHeaders({ 'x-access-token': 'token-xyz' }),
    'token-xyz'
  );
  assert.equal(extractAccessTokenFromHeaders({}), null);
});

test('request interceptor attaches Bearer token and response interceptor updates in-memory token from X-Access-Token', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    setAccessToken('initial-access-token');

    let capturedAuthHeader = null;
    let capturedWithCredentials = null;

    api.defaults.adapter = async (config) => {
      capturedAuthHeader =
        typeof config.headers?.get === 'function'
          ? config.headers.get('Authorization')
          : config.headers?.Authorization;
      capturedWithCredentials = config.withCredentials;

      return {
        data: { ok: true },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders({ 'X-Access-Token': 'rotated-access-token' }),
        config,
      };
    };

    await api.get('/users/me');

    assert.equal(capturedWithCredentials, true);
    assert.equal(capturedAuthHeader, 'Bearer initial-access-token');
    assert.equal(getAccessToken(), 'rotated-access-token');
  } finally {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
  }
});

test('response error interceptor preserves userMessage extraction', async () => {
  clearAccessToken();
  const originalAdapter = api.defaults.adapter;

  try {
    api.defaults.adapter = async (config) => {
      const error = new Error('Request failed with status code 400');
      error.config = config;
      error.response = {
        status: 400,
        data: { message: 'bad request' },
        headers: new AxiosHeaders(),
        config,
      };
      throw error;
    };

    await assert.rejects(() => api.get('/movies/invalid'), (err) => {
      assert.equal(err.userMessage, 'bad request');
      return true;
    });
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});
