import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { moviesApi } from '../api/moviesApi.js';
import { MovieCollectionView } from '../components/MovieCollectionView.jsx';
import { useMovieCollection } from '../hooks/useMovieCollection.js';

export function UpcomingMoviesPage() {
  const fetchUpcoming = useCallback(
    (config) => moviesApi.getUpcomingMovies(config),
    []
  );
  const { movies, isLoading, error, refetch } = useMovieCollection(
    fetchUpcoming,
    { fallbackError: 'Could not load upcoming movies.' }
  );

  return (
    <MovieCollectionView
      title="Upcoming Movies"
      description="Scheduled upcoming releases ordered by release date."
      movies={movies}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      emptyTitle="No upcoming movies"
      emptyDescription="No upcoming releases are scheduled at the moment."
      headerActions={
        <Link
          to={ROUTES.MOVIES}
          className="inline-flex h-9 items-center rounded-lg border border-border-subtle bg-surface-elevated px-3.5 text-sm font-medium text-ink-primary transition-colors hover:border-primary-hover hover:bg-primary-hover hover:text-on-primary"
        >
          Explore all movies
        </Link>
      }
    />
  );
}
