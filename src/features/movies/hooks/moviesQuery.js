import { MOVIE_CATEGORIES } from '../../../shared/utils/constants.js';

export function toCategorySlug(category) {
  if (typeof category !== 'string') return '';
  return category.trim().toLowerCase();
}

export function resolveMovieCategory(param) {
  if (typeof param !== 'string') return null;
  let decoded = param;
  try {
    decoded = decodeURIComponent(param);
  } catch {
    return null;
  }
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return null;
  return (
    MOVIE_CATEGORIES.find((item) => item.toLowerCase() === normalized) ?? null
  );
}

export function buildMoviesFilterKey(search = '', category = '') {
  const normalizedSearch = typeof search === 'string' ? search.trim() : '';
  const normalizedCategory =
    typeof category === 'string' ? category.trim() : '';
  return `${normalizedSearch}::${normalizedCategory}`;
}

export function resolveActivePage(pageState, filterKey) {
  if (!pageState || pageState.key !== filterKey) {
    return 1;
  }
  const page = Number(pageState.page);
  return Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
}

export function getPreviousPageNumber(currentPage) {
  const numeric = Number(currentPage);
  if (!Number.isFinite(numeric) || numeric <= 1) return 1;
  return Math.floor(numeric) - 1;
}

export function getNextPageNumber(currentPage, totalPages) {
  const page = Number(currentPage);
  const maxPage = Number(totalPages);
  if (!Number.isFinite(maxPage) || maxPage <= 0) return 1;
  if (!Number.isFinite(page) || page < 1) return 1;
  return page < maxPage ? Math.floor(page) + 1 : Math.floor(maxPage);
}

export function hasVisiblePagination(pagination) {
  return Boolean(
    pagination &&
      Number(pagination.total) > 0 &&
      Number(pagination.total_pages) > 0
  );
}
