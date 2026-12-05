import { useId, useRef } from 'react';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { MovieCard } from './MovieCard.jsx';

const DEFAULT_SCROLL_OFFSET = 480;

export function MovieCarousel({
  title,
  subtitle = '',
  movies = [],
  isLoading = false,
  emptyTitle = 'No movies available',
  emptyDescription = 'No films are available in this section yet.',
  action = null,
  skeletonCount = 5,
}) {
  const headingId = useId();
  const trackRef = useRef(null);
  const safeMovies = Array.isArray(movies) ? movies.filter(Boolean) : [];
  const hasMovies = safeMovies.length > 0;

  const handleScroll = (direction) => {
    const container = trackRef.current;
    if (!container) return;

    const delta = direction * DEFAULT_SCROLL_OFFSET;
    if (typeof container.scrollBy === 'function') {
      container.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      container.scrollLeft += delta;
    }
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id={headingId}
            className="text-xl font-bold text-ink-primary sm:text-2xl"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {action}
          {!isLoading && hasMovies && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScroll(-1)}
                aria-label={`Scroll ${title} left`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink-primary"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => handleScroll(1)}
                aria-label={`Scroll ${title} right`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink-primary"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div
          className="flex gap-4 overflow-hidden"
          aria-label={`Loading ${title}`}
        >
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <div
              key={index}
              className="w-44 shrink-0 animate-pulse overflow-hidden rounded-xl border border-border-subtle bg-surface sm:w-48 lg:w-52"
            >
              <div className="aspect-2/3 w-full bg-surface-elevated" />
              <div className="space-y-2 p-3.5">
                <div className="h-4 w-3/4 rounded bg-surface-elevated" />
                <div className="h-3 w-1/2 rounded bg-surface-elevated" />
              </div>
            </div>
          ))}
        </div>
      ) : !hasMovies ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 scroll-smooth"
        >
          {safeMovies.map((movie, index) => (
            <div
              key={movie.id ?? index}
              className="w-44 shrink-0 snap-start sm:w-48 lg:w-52"
            >
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
