import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { MOVIE_CATEGORIES, ROUTES } from '../../../shared/utils/constants.js';
import { DEFAULT_MOVIES_LIMIT } from '../api/moviesApi.js';
import { MovieCollectionView } from '../components/MovieCollectionView.jsx';
import {
  buildMoviesFilterKey,
  getNextPageNumber,
  getPreviousPageNumber,
  resolveActivePage,
  resolveMovieCategory,
} from '../hooks/moviesQuery.js';
import { useMovies } from '../hooks/useMovies.js';

export function InvalidCategoryView({ requestedCategory = '' }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="border-b border-border-subtle pb-6">
        <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl">
          Category not found
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Select one of the available genres below or browse the full catalog.
        </p>
      </div>

      <EmptyState
        title="Unknown movie category"
        description={
          requestedCategory
            ? `No category matches "${requestedCategory}".`
            : 'No movie category was specified.'
        }
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to={ROUTES.MOVIES}
              className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Explore all movies
            </Link>
            <Link
              to={ROUTES.HOME}
              className="inline-flex h-9 items-center rounded-lg border border-border-subtle bg-surface-elevated px-4 text-sm font-medium text-ink-primary transition-colors hover:border-primary-hover hover:bg-primary-hover hover:text-on-primary"
            >
              Back to Home
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {MOVIE_CATEGORIES.map((item) => (
          <Link
            key={item}
            to={ROUTES.movieCategory(item)}
            className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-primary hover:bg-surface-elevated"
          >
            {item}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CategoryMoviesPage() {
  const { category: categoryParam } = useParams();
  const canonicalCategory = resolveMovieCategory(categoryParam);

  const [prevCategory, setPrevCategory] = useState(canonicalCategory);
  const [search, setSearch] = useState('');
  if (canonicalCategory !== prevCategory) {
    setPrevCategory(canonicalCategory);
    setSearch('');
  }

  const debouncedSearch = useDebounce(search, 350);
  const activeSearch = search.trim() ? debouncedSearch : '';
  const filterKey = buildMoviesFilterKey(
    activeSearch,
    canonicalCategory || ''
  );
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const currentPage = resolveActivePage(pageState, filterKey);

  const { movies, pagination, isLoading, error, refetch } = useMovies({
    search: activeSearch,
    category: canonicalCategory || '',
    page: currentPage,
    limit: DEFAULT_MOVIES_LIMIT,
    enabled: Boolean(canonicalCategory),
  });

  if (!canonicalCategory) {
    return <InvalidCategoryView requestedCategory={categoryParam} />;
  }

  const handleResetSearch = () => {
    setSearch('');
    setPageState({
      key: buildMoviesFilterKey('', canonicalCategory),
      page: 1,
    });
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

  return (
    <MovieCollectionView
      title={canonicalCategory}
      description={`Browse ${canonicalCategory} films in the ScreenLog catalog.`}
      movies={movies}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      hasActiveFilters={Boolean(search.trim())}
      onClearFilters={handleResetSearch}
      emptyTitle={`No ${canonicalCategory} movies found`}
      emptyDescription={
        search.trim()
          ? `No ${canonicalCategory} films match "${search.trim()}".`
          : `No films are cataloged under ${canonicalCategory} yet.`
      }
      pagination={pagination}
      onPreviousPage={handlePreviousPage}
      onNextPage={handleNextPage}
      headerActions={
        <Link
          to={ROUTES.MOVIES}
          className="inline-flex h-9 items-center rounded-lg border border-border-subtle bg-surface-elevated px-3.5 text-sm font-medium text-ink-primary transition-colors hover:border-primary-hover hover:bg-primary-hover hover:text-on-primary"
        >
          Explore all movies
        </Link>
      }
      controls={
        <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="category-movie-search" className="sr-only">
              Search {canonicalCategory} movies
            </label>
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id="category-movie-search"
              type="search"
              placeholder={`Search within ${canonicalCategory}…`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 w-full rounded-lg border border-border-subtle bg-surface-input pl-9 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted/70 focus:border-primary focus:outline-none"
            />
          </div>
          {search.trim() && (
            <Button variant="ghost" size="sm" onClick={handleResetSearch}>
              Clear search
            </Button>
          )}
        </div>
      }
    />
  );
}
