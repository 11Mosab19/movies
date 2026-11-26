import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { MovieCard } from './MovieCard.jsx';

export function MovieGrid({ movies, isLoading, error, onRetry }) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        aria-label="Loading movies"
      >
        {Array.from({ length: 10 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-xl border border-[#262B36] bg-[#171A21]"
          >
            <div className="aspect-2/3 w-full bg-[#1E222B]" />
            <div className="space-y-2 p-3.5">
              <div className="h-4 w-3/4 rounded bg-[#1E222B]" />
              <div className="h-3 w-1/2 rounded bg-[#1E222B]" />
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

  if (!movies || movies.length === 0) {
    return (
      <EmptyState
        title="No movies found"
        description="No films match your current search or filter settings."
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {movies.map((movie) => (
        <MovieCard key={movie.id ?? movie._id} movie={movie} />
      ))}
    </div>
  );
}
