import { Link } from 'react-router-dom';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import {
  formatRuntime,
  isSafeHttpUrl,
} from '../../../shared/utils/formatters.js';

export function MovieCard({ movie }) {
  const movieId = movie.id ?? movie._id;
  const poster = movie.posterUrl || movie.poster;
  const safePoster = isSafeHttpUrl(poster) ? poster : null;
  const runtime = formatRuntime(movie.runtime ?? movie.duration);
  const genres = Array.isArray(movie.genres) ? movie.genres.slice(0, 2) : [];

  return (
    <Link
      to={`/movies/${movieId}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#262B36] bg-[#171A21] transition-colors hover:border-[#3A4152]"
    >
      <div className="relative aspect-2/3 w-full overflow-hidden bg-[#1E222B]">
        {safePoster ? (
          <img
            src={safePoster}
            alt={movie.title || 'Movie poster'}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
            <svg
              className="mb-2 h-8 w-8 text-[#4B5364]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M7 5v14M17 5v14" />
            </svg>
            <span className="line-clamp-2 text-xs font-medium text-[#9AA3B2]">
              {movie.title}
            </span>
          </div>
        )}

        <div className="absolute right-2.5 top-2.5">
          <RatingBadge rating={movie.averageRating ?? movie.rating} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
        <div>
          <h3 className="line-clamp-1 text-sm font-semibold text-[#F3F1EC] group-hover:text-[#E5A93B]">
            {movie.title || 'Untitled film'}
          </h3>
          <p className="mt-1 text-xs text-[#9AA3B2]">
            {[movie.releaseYear, runtime].filter(Boolean).join(' • ') ||
              'Details unavailable'}
          </p>
        </div>

        {genres.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {genres.map((genre) => (
              <span
                key={genre}
                className="rounded border border-[#262B36] bg-[#11141A] px-2 py-0.5 text-[11px] text-[#9AA3B2]"
              >
                {genre}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
