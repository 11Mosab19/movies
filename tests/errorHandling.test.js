import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosHeaders } from 'axios';
import api from '../src/services/axios.js';
import { extractErrorMessage } from '../src/shared/utils/formatters.js';

function createStatusError(status, data, config) {
  const error = new Error(`Request failed with status ${status}`);
  error.config = config;
  error.response = {
    status,
    data,
    headers: new AxiosHeaders(),
    config,
  };
  return error;
}

test('axios interceptor surfaces backend error messages for 400, 403, 404, 409, 429 and masks raw 500 internals', async () => {
  const originalAdapter = api.defaults.adapter;

  try {
    const cases = [
      { status: 400, message: 'bad request', expected: 'bad request' },
      { status: 403, message: 'forbidden', expected: 'forbidden' },
      { status: 404, message: 'movie not found', expected: 'movie not found' },
      {
        status: 409,
        message: 'movie is already in watch list',
        expected: 'movie is already in watch list',
      },
      {
        status: 429,
        message: 'too many requests',
        expected: 'too many requests',
      },
      {
        status: 500,
        message: 'internal server error',
        expected: 'Internal server error. Please try again later.',
      },
    ];

    for (const item of cases) {
      api.defaults.adapter = async (config) => {
        throw createStatusError(item.status, { message: item.message }, config);
      };

      await assert.rejects(
        () => api.get('/movies/1'),
        (err) => {
          assert.equal(err.userMessage, item.expected);
          return true;
        }
      );
    }
  } finally {
    api.defaults.adapter = originalAdapter;
  }
});

test('extractErrorMessage hides raw 5xx HTML/stack traces and handles network errors', () => {
  const rawServerError = {
    response: {
      status: 502,
      data: '<html>Bad Gateway stack trace</html>',
    },
    message: 'Request failed with status code 502',
  };
  assert.equal(
    extractErrorMessage(rawServerError),
    'Server error. Please try again later.'
  );

  const networkError = new Error('Network Error');
  assert.equal(extractErrorMessage(networkError), 'Network Error');
});
