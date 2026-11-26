import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { DEFAULT_MOVIES_LIMIT } from '../api/moviesApi.js';
import { MovieFilters } from '../components/MovieFilters.jsx';
import { MovieGrid } from '../components/MovieGrid.jsx';
import {
  buildMoviesFilterKey,
  getNextPageNumber,
  getPreviousPageNumber,
  hasVisiblePagination,
  resolveActivePage,
} from '../hooks/moviesQuery.js';
import { useMovies } from '../hooks/useMovies.js';

export function MoviesPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const debouncedSearch = useDebounce(search, 350);
  const filterKey = buildMoviesFilterKey(debouncedSearch, category);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const currentPage = resolveActivePage(pageState, filterKey);

  const { movies, pagination, isLoading, error, refetch } = useMovies({
    search: debouncedSearch,
    category,
    page: currentPage,
    limit: DEFAULT_MOVIES_LIMIT,
  });

  const handleReset = () => {
    setSearch('');
    setCategory('');
    setPageState({ key: buildMoviesFilterKey('', ''), page: 1 });
  };

  const handlePreviousPage = () => {
    if (currentPage <= 1 || isLoading) return;
    setPageState({
      key: filterKey,
      page: getPreviousPageNumber(currentPage),
    });
  };

  const handleNextPage = () => {
    if (currentPage >= pagination.total_pages || isLoading) return;
    setPageState({
      key: filterKey,
      page: getNextPageNumber(currentPage, pagination.total_pages),
    });
  };

  const hasActiveFilters = Boolean(search.trim() || category);
  const showPagination = !error && hasVisiblePagination(pagination);

  return (
    <section className="flex flex-col gap-6">
      <div className="border-b border-[#262B36] pb-6">
        <h1 className="text-3xl font-bold text-[#F3F1EC] sm:text-4xl">
          Browse films
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9AA3B2]">
          Explore the catalog, filter by category, save titles to your watchlist, and read community reviews.
        </p>
      </div>

      <MovieFilters
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        onReset={handleReset}
      />

      <MovieGrid
        movies={movies}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleReset}
      />

      {showPagination && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#262B36] pt-6">
          <p className="text-xs text-[#9AA3B2]">
            Page {pagination.page} of {pagination.total_pages} ({pagination.total}{' '}
            {pagination.total === 1 ? 'film' : 'films'})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={handlePreviousPage}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.total_pages || isLoading}
              onClick={handleNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
