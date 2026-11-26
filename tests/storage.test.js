import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../src/shared/utils/storage.js';

test('in-memory access token storage sets, gets, trims, and clears without browser storage', () => {
  clearAccessToken();
  assert.equal(getAccessToken(), null);

  setAccessToken('  jwt.header.payload  ');
  assert.equal(getAccessToken(), 'jwt.header.payload');

  setAccessToken('');
  assert.equal(getAccessToken(), null);

  setAccessToken('valid-token');
  assert.equal(getAccessToken(), 'valid-token');

  clearAccessToken();
  assert.equal(getAccessToken(), null);
});
