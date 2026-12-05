import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { MovieCard } from './MovieCard.jsx';

export function MovieGrid({
  movies,
  isLoading,
  error,
  onRetry,
  hasActiveFilters = false,
  onClearFilters = null,
  emptyTitle = 'No movies found',
  emptyDescription = '',
}) {
  const hasMovies = Array.isArray(movies) && movies.length > 0;

  if (isLoading && !hasMovies) {
    return (
      <div
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        aria-label="Loading movies"
      >
        {Array.from({ length: 10 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-xl border border-border-subtle bg-surface"
          >
            <div className="aspect-2/3 w-full bg-surface-elevated" />
            <div className="space-y-2 p-3.5">
              <div className="h-4 w-3/4 rounded bg-surface-elevated" />
              <div className="h-3 w-1/2 rounded bg-surface-elevated" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <ErrorMessage
        title="Could not load movies"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (!hasMovies) {
    return (
      <EmptyState
        title={emptyTitle}
        description={
          emptyDescription ||
          (hasActiveFilters
            ? 'No films match your current search or category filter.'
            : 'No films are available yet.')
        }
        action={
          hasActiveFilters && onClearFilters ? (
            <Button variant="secondary" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <div
      aria-busy={isLoading}
      className={`grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${
        isLoading ? 'opacity-60' : 'opacity-100'
      }`}
    >
      {movies.map((movie) => (
        <MovieCard key={movie.id} movie={movie} />
      ))}
    </div>
  );
}
