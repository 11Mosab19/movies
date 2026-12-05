import { Link } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { WATCHLIST_STATUS } from '../../../shared/utils/constants.js';
import { formatDate } from '../../../shared/utils/formatters.js';

export function WatchlistGrid({ items, onUpdateStatus, onRemove }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {items.map((entry) => {
        const movieId = entry.movie_id;
        const status = entry.status || WATCHLIST_STATUS.LISTED;
        const isWatched = status === WATCHLIST_STATUS.WATCHED;
        const addedLabel = formatDate(entry.set_at);

        return (
          <article
            key={movieId}
            className="flex gap-4 rounded-xl border border-border-subtle bg-surface p-4"
          >
            <Link
              to={`/movies/${movieId}`}
              className="h-32 w-22 shrink-0 overflow-hidden rounded-lg border border-border-subtle"
            >
              <MediaImage
                src={entry.poster_url}
                alt={entry.title || 'Movie poster'}
                variant="poster"
                placeholderLabel="No poster"
                className="h-full w-full"
              />
            </Link>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/movies/${movieId}`}
                    className="truncate text-base font-semibold text-ink-primary underline-offset-4 hover:underline"
                  >
                    {entry.title || 'Untitled film'}
                  </Link>
                  <span className="shrink-0 rounded border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] capitalize text-ink-muted">
                    {status}
                  </span>
                </div>

                {addedLabel && (
                  <p className="mt-1 text-xs text-ink-muted">
                    Added {addedLabel}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={isWatched ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() =>
                    onUpdateStatus(
                      movieId,
                      isWatched
                        ? WATCHLIST_STATUS.LISTED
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
