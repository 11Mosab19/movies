import { Link } from 'react-router-dom';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';

export function MovieCard({ movie }) {
  const movieId = movie.id;
  const displayRating =
    movie.imdb_rating ??
    (movie.internal_rating > 0 ? movie.internal_rating : null);

  return (
    <Link
      to={`/movies/${movieId}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface transition-colors hover:border-primary"
    >
      <div className="relative aspect-2/3 w-full overflow-hidden">
        <MediaImage
          src={movie.poster_url}
          alt={movie.title || 'Movie poster'}
          variant="poster"
          placeholderLabel={movie.title}
          className="h-full w-full"
        />

        <div className="absolute right-2.5 top-2.5">
          <RatingBadge rating={displayRating} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
        <div>
          <h3 className="line-clamp-1 text-sm font-semibold text-ink-primary underline-offset-4 group-hover:underline">
            {movie.title || 'Untitled film'}
          </h3>
          {typeof movie.reviews_count === 'number' && (
            <p className="mt-1 text-xs text-ink-muted">
              {movie.reviews_count}{' '}
              {movie.reviews_count === 1 ? 'review' : 'reviews'}
            </p>
          )}
        </div>

        {movie.category && (
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] text-ink-muted">
              {movie.category}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
