import { Button } from '../../../shared/components/Button.jsx';
import { hasVisiblePagination } from '../hooks/moviesQuery.js';
import { MovieGrid } from './MovieGrid.jsx';

export function MovieCollectionView({
  title,
  description = '',
  movies = [],
  isLoading = false,
  error = '',
  onRetry = null,
  emptyTitle = 'No movies found',
  emptyDescription = 'No films are available in this collection yet.',
  hasActiveFilters = false,
  onClearFilters = null,
  pagination = null,
  onPreviousPage = null,
  onNextPage = null,
  headerActions = null,
  controls = null,
}) {
  const showPagination = !error && hasVisiblePagination(pagination);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm text-ink-muted">
              {description}
            </p>
          )}
        </div>

        {headerActions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerActions}
          </div>
        )}
      </div>

      {controls}

      <MovieGrid
        movies={movies}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onClearFilters}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
      />

      {showPagination && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-6">
          <p className="text-xs text-ink-muted">
            Page {pagination.page} of {pagination.total_pages} ({pagination.total}{' '}
            {pagination.total === 1 ? 'film' : 'films'})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={onPreviousPage}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.total_pages || isLoading}
              onClick={onNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
