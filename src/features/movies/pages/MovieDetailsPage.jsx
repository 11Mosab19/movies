import { Link, useParams } from 'react-router-dom';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  formatDate,
  formatRating,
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

  const movieId = movie.id ?? id;
  const releaseDateLabel = formatDate(movie.release_date);
  const actors = Array.isArray(movie.actors) ? movie.actors : [];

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
        <MediaImage
          src={movie.poster_url}
          alt={movie.title || 'Movie poster'}
          variant="poster"
          placeholderLabel="No poster available"
          loading="eager"
          className="aspect-2/3 w-full max-w-[260px] rounded-xl border border-[#262B36]"
        />

        <div className="flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <RatingBadge rating={movie.imdb_rating} />
              <span className="text-xs text-[#9AA3B2]">
                ScreenLog: {formatRating(movie.internal_rating)}
              </span>
              {releaseDateLabel && (
                <span className="text-sm text-[#9AA3B2]">
                  {releaseDateLabel}
                </span>
              )}
              {movie.status && (
                <span className="text-xs capitalize text-[#9AA3B2]">
                  {movie.status}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-bold text-[#F3F1EC] sm:text-4xl">
              {movie.title}
            </h1>

            {movie.producer_name && (
              <p className="mt-2 text-sm text-[#9AA3B2]">
                Produced by{' '}
                <span className="font-medium text-[#F3F1EC]">
                  {movie.producer_name}
                </span>
              </p>
            )}
          </div>

          {movie.category && (
            <div className="flex flex-wrap gap-2">
              <span className="rounded-md border border-[#262B36] bg-[#171A21] px-2.5 py-1 text-xs font-medium text-[#D4D8E0]">
                {movie.category}
              </span>
            </div>
          )}

          {movie.story_line ? (
            <p className="max-w-2xl text-sm leading-relaxed text-[#D4D8E0]">
              {movie.story_line}
            </p>
          ) : null}

          {actors.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-[#F3F1EC]">Cast</h2>
              <ul className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {actors.map((actor) => (
                  <li
                    key={actor.actor_id ?? actor.name}
                    className="flex items-center gap-3 rounded-lg border border-[#262B36] bg-[#171A21] p-2.5"
                  >
                    <MediaImage
                      src={actor.image_url}
                      alt={actor.name || 'Actor'}
                      variant="actor"
                      className="h-12 w-12 shrink-0 rounded-full border border-[#262B36]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F3F1EC]">
                        {actor.name}
                      </p>
                      {(actor.character_name || actor.role) && (
                        <p className="truncate text-xs text-[#9AA3B2]">
                          {[actor.character_name, actor.role]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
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
