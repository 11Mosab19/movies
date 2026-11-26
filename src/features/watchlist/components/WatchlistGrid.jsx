import { Link } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { WATCHLIST_STATUS } from '../../../shared/utils/constants.js';
import { isSafeHttpUrl } from '../../../shared/utils/formatters.js';

export function WatchlistGrid({ items, onUpdateStatus, onRemove }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((entry) => {
        const movie = entry.movie || entry;
        const movieId = movie.id ?? movie._id ?? entry.movieId;
        const status = entry.status || WATCHLIST_STATUS.WANT_TO_WATCH;
        const isWatched = status === WATCHLIST_STATUS.WATCHED;
        const safePoster = isSafeHttpUrl(movie.posterUrl || movie.poster)
          ? movie.posterUrl || movie.poster
          : null;

        return (
          <article
            key={entry.id ?? entry._id ?? movieId}
            className="flex gap-4 rounded-xl border border-[#262B36] bg-[#171A21] p-4"
          >
            <Link
              to={`/movies/${movieId}`}
              className="h-32 w-22 shrink-0 overflow-hidden rounded-lg border border-[#262B36] bg-[#1E222B]"
            >
              {safePoster ? (
                <img
                  src={safePoster}
                  alt={movie.title || 'Movie poster'}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs text-[#9AA3B2]">
                  No poster
                </div>
              )}
            </Link>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/movies/${movieId}`}
                    className="truncate text-base font-semibold text-[#F3F1EC] hover:text-[#E5A93B]"
                  >
                    {movie.title || 'Untitled film'}
                  </Link>
                  <RatingBadge rating={movie.averageRating ?? movie.rating} />
                </div>

                <p className="mt-1 text-xs text-[#9AA3B2]">
                  {movie.releaseYear || 'Year unknown'}
                  {Array.isArray(movie.genres) && movie.genres.length > 0
                    ? ` — ${movie.genres.slice(0, 2).join(', ')}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={isWatched ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() =>
                    onUpdateStatus(
                      movieId,
                      isWatched
                        ? WATCHLIST_STATUS.WANT_TO_WATCH
                        : WATCHLIST_STATUS.WATCHED
                    )
                  }
                >
                  {isWatched ? 'Watched' : 'Mark watched'}
                </Button>

                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => onRemove(movieId)}
                >
                  Remove
                </Button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
