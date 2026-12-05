import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { moviesApi } from '../api/moviesApi.js';
import { MovieCollectionView } from '../components/MovieCollectionView.jsx';
import { useMovieCollection } from '../hooks/useMovieCollection.js';

export function TopRatedMoviesPage() {
  const fetchTopRated = useCallback(
    (config) => moviesApi.getTopRatedMovies(config),
    []
  );
  const { movies, isLoading, error, refetch } = useMovieCollection(
    fetchTopRated,
    { fallbackError: 'Could not load top rated movies.' }
  );

  return (
    <MovieCollectionView
      title="Top Rated Movies"
      description="Critically acclaimed films ordered by IMDb rating."
      movies={movies}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      emptyTitle="No top rated movies yet"
      emptyDescription="Top-rated films will appear here once ratings are available."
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
