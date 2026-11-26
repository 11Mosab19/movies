import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMoviesFilterKey,
  getNextPageNumber,
  getPreviousPageNumber,
  hasVisiblePagination,
  resolveActivePage,
} from '../src/features/movies/hooks/moviesQuery.js';

test('changing search or category resets active page to 1 automatically', () => {
  const initialKey = buildMoviesFilterKey('', '');
  const pageState = { key: initialKey, page: 3 };

  assert.equal(resolveActivePage(pageState, initialKey), 3);

  const searchChangedKey = buildMoviesFilterKey('batman', '');
  assert.equal(resolveActivePage(pageState, searchChangedKey), 1);

  const categoryChangedKey = buildMoviesFilterKey('batman', 'Action');
  assert.equal(resolveActivePage({ key: searchChangedKey, page: 4 }, categoryChangedKey), 1);
});

test('previous and next page helpers respect pagination boundaries', () => {
  assert.equal(getPreviousPageNumber(1), 1);
  assert.equal(getPreviousPageNumber(0), 1);
  assert.equal(getPreviousPageNumber(3), 2);

  assert.equal(getNextPageNumber(1, 5), 2);
  assert.equal(getNextPageNumber(5, 5), 5);
  assert.equal(getNextPageNumber(6, 5), 5);
  assert.equal(getNextPageNumber(1, 0), 1);
});

test('hasVisiblePagination hides controls on zero results and shows them for valid results', () => {
  assert.equal(
    hasVisiblePagination({ page: 1, limit: 10, total: 0, total_pages: 0 }),
    false
  );
  assert.equal(
    hasVisiblePagination({ page: 1, limit: 10, total: 8, total_pages: 1 }),
    true
  );
  assert.equal(
    hasVisiblePagination({ page: 2, limit: 10, total: 25, total_pages: 3 }),
    true
  );
});
