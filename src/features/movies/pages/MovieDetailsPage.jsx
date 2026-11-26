import { Link, useParams } from 'react-router-dom';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  formatRuntime,
  isSafeHttpUrl,
} from '../../../shared/utils/formatters.js';
import { ReviewsSection } from '../../reviews/components/ReviewsSection.jsx';
import { WatchlistButton } from '../../watchlist/components/WatchlistButton.jsx';
import { useWatchlist } from '../../watchlist/hooks/useWatchlist.js';
import { useMovieDetails } from '../hooks/useMovieDetails.js';

export function MovieDetailsPage() {
  const { id } = useParams();
  const { movie, isLoading, error, refetch } = useMovieDetails(id);
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  if (isLoading) {
    return <Loader label="Loading movie details…" fullScreen />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          to={ROUTES.HOME}
          className="inline-flex text-sm font-medium text-[#9AA3B2] hover:text-[#F3F1EC]"
        >
          Back to movies
        </Link>
        <ErrorMessage
          title="Could not load movie"
          message={error}
          onRetry={refetch}
        />
      </div>
    );
  }

  if (!movie) {
    return null;
  }

  const movieId = movie.id ?? movie._id ?? id;
  const poster = movie.posterUrl || movie.poster;
  const safePoster = isSafeHttpUrl(poster) ? poster : null;
  const runtime = formatRuntime(movie.runtime ?? movie.duration);
  const genres = Array.isArray(movie.genres) ? movie.genres : [];
  const cast = Array.isArray(movie.cast) ? movie.cast : [];

  return (
    <article>
      <Link
        to={ROUTES.HOME}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9AA3B2] transition-colors hover:text-[#F3F1EC]"
      >
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
        <span>Back to movies</span>
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-[260px_1fr]">
        <div className="aspect-2/3 w-full max-w-[260px] overflow-hidden rounded-xl border border-[#262B36] bg-[#171A21]">
          {safePoster ? (
            <img
              src={safePoster}
              alt={movie.title || 'Movie poster'}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-[#9AA3B2]">
              No poster available
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <RatingBadge rating={movie.averageRating ?? movie.rating} />
              {movie.releaseYear && (
                <span className="text-sm text-[#9AA3B2]">
                  {movie.releaseYear}
                </span>
              )}
              {runtime && (
                <span className="text-sm text-[#9AA3B2]">{runtime}</span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-bold text-[#F3F1EC] sm:text-4xl">
              {movie.title}
            </h1>

            {movie.director && (
              <p className="mt-2 text-sm text-[#9AA3B2]">
                Directed by{' '}
                <span className="font-medium text-[#F3F1EC]">
                  {movie.director}
                </span>
              </p>
            )}
          </div>

          {genres.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-md border border-[#262B36] bg-[#171A21] px-2.5 py-1 text-xs font-medium text-[#D4D8E0]"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          {movie.description || movie.synopsis ? (
            <p className="max-w-2xl text-sm leading-relaxed text-[#D4D8E0]">
              {movie.description || movie.synopsis}
            </p>
          ) : null}

          {cast.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-[#F3F1EC]">Cast</h2>
              <p className="mt-1 text-sm text-[#9AA3B2]">{cast.join(', ')}</p>
            </div>
          )}

          <div className="pt-1">
            <WatchlistButton
              movieId={movieId}
              isSaved={isInWatchlist(movieId)}
              onToggle={toggleWatchlist}
            />
          </div>
        </div>
      </div>

      <ReviewsSection key={movieId} movieId={movieId} />
    </article>
  );
}
