import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { getFirstName } from '../../../shared/utils/formatters.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { MovieCarousel } from '../components/MovieCarousel.jsx';
import { useHome } from '../hooks/useHome.js';

export function HomeDashboard({
  home,
  isLoading = false,
  error = '',
  onRetry = null,
  displayName = '',
}) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const firstName = getFirstName(displayName);

  const safeHome = home && typeof home === 'object' ? home : {};
  const popularMovies = Array.isArray(safeHome.popular_movies)
    ? safeHome.popular_movies.filter(Boolean)
    : [];
  const topRatedMovies = Array.isArray(safeHome.top_rated_movies)
    ? safeHome.top_rated_movies.filter(Boolean)
    : [];
  const upcomingMovies = Array.isArray(safeHome.upcoming_movies)
    ? safeHome.upcoming_movies.filter(Boolean)
    : [];
  const categories = Array.isArray(safeHome.categories)
    ? safeHome.categories.filter(
        (category) => typeof category === 'string' && category.trim()
      )
    : [];

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(
      trimmed
        ? `${ROUTES.MOVIES}?search=${encodeURIComponent(trimmed)}`
        : ROUTES.MOVIES
    );
  };

  return (
    <div className="flex flex-col gap-10">
      <section
        aria-labelledby="home-welcome-heading"
        className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Discover
        </p>
        <h1
          id="home-welcome-heading"
          className="mt-2 text-3xl font-bold text-ink-primary sm:text-4xl"
        >
          {firstName ? `Welcome back, ${firstName}` : 'Welcome to ScreenLog'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Discover popular community favorites, top-rated classics, and upcoming releases, or search the full catalog.
        </p>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <label htmlFor="home-search" className="sr-only">
              Search movies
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
              id="home-search"
              type="search"
              placeholder="Search movies by title…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-10 w-full rounded-lg border border-border-subtle bg-surface-input pl-9 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted/70 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
            <Link
              to={ROUTES.MOVIES}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated px-4 text-sm font-medium text-ink-primary transition-colors hover:border-primary-hover hover:bg-primary-hover hover:text-on-primary"
            >
              Explore catalog
            </Link>
          </div>
        </form>
      </section>

      {error ? (
        <ErrorMessage
          title="Could not load home catalog"
          message={error}
          onRetry={onRetry}
        />
      ) : (
        <>
          <MovieCarousel
            title="Popular Movies"
            subtitle="Trending films based on community reviews and ratings."
            movies={popularMovies}
            isLoading={isLoading}
            emptyTitle="No popular movies yet"
            emptyDescription="Popular titles will appear here as community reviews grow."
            action={
              <Link
                to={ROUTES.MOVIES_POPULAR}
                className="text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                See All
              </Link>
            }
          />

          <MovieCarousel
            title="Top Rated Movies"
            subtitle="Highest-ranked titles by IMDb rating."
            movies={topRatedMovies}
            isLoading={isLoading}
            emptyTitle="No top rated movies yet"
            emptyDescription="Top-rated films will appear here once ratings are available."
            action={
              <Link
                to={ROUTES.MOVIES_TOP_RATED}
                className="text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                See All
              </Link>
            }
          />

          <MovieCarousel
            title="Upcoming Movies"
            subtitle="Scheduled releases coming soon."
            movies={upcomingMovies}
            isLoading={isLoading}
            emptyTitle="No upcoming movies"
            emptyDescription="No upcoming releases are scheduled right now."
            action={
              <Link
                to={ROUTES.MOVIES_UPCOMING}
                className="text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                See All
              </Link>
            }
          />

          <section aria-labelledby="home-categories-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="home-categories-heading"
                  className="text-xl font-bold text-ink-primary sm:text-2xl"
                >
                  Categories
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Browse the catalog by genre in Explore.
                </p>
              </div>
              <Link
                to={ROUTES.MOVIES}
                className="text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
              >
                View all in Explore
              </Link>
            </div>

            {isLoading ? (
              <div
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                aria-label="Loading Categories"
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-12 animate-pulse rounded-xl border border-border-subtle bg-surface"
                  />
                ))}
              </div>
            ) : categories.length === 0 ? (
              <EmptyState
                title="No categories available"
                description="Categories will appear here once films are cataloged."
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {categories.map((category, index) => (
                  <Link
                    key={`${category}-${index}`}
                    to={ROUTES.movieCategory(category)}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm font-medium text-ink-primary transition-colors hover:border-primary hover:bg-surface-elevated"
                  >
                    <span className="truncate">{category}</span>
                    <svg
                      className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink-primary"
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
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function HomePage() {
  const { home, isLoading, error, refetch } = useHome();
  const auth = useContext(AuthContext);
  const firstName =
    getFirstName(auth?.user?.full_name) || getFirstName(auth?.user?.name);

  return (
    <HomeDashboard
      home={home}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      displayName={firstName}
    />
  );
}
