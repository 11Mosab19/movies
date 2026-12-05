import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { MovieCollectionView } from '../components/MovieCollectionView.jsx';
import { useHome } from '../hooks/useHome.js';

export function PopularMoviesPage() {
  const { home, isLoading, error, refetch } = useHome();
  const popularMovies = Array.isArray(home?.popular_movies)
    ? home.popular_movies.filter(Boolean)
    : [];

  return (
    <MovieCollectionView
      title="Popular Movies"
      description="Featured community favorites ordered by review count and ScreenLog rating from the home catalog."
      movies={popularMovies}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      emptyTitle="No popular movies yet"
      emptyDescription="Popular titles will appear here as community reviews grow."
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
