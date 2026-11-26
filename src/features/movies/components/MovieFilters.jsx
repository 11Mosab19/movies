import { Button } from '../../../shared/components/Button.jsx';
import { MOVIE_GENRES } from '../../../shared/utils/constants.js';

export function MovieFilters({
  search,
  onSearchChange,
  genre,
  onGenreChange,
  sort,
  onSortChange,
  onReset,
}) {
  const hasActiveFilters = Boolean(search || genre || sort !== 'newest');

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#262B36] bg-[#171A21] p-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <label htmlFor="movie-search" className="sr-only">
          Search movies
        </label>
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687182]"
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
          id="movie-search"
          type="search"
          placeholder="Search by title or director…"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          className="h-10 w-full rounded-lg border border-[#262B36] bg-[#11141A] pl-9 pr-3.5 text-sm text-[#F3F1EC] placeholder:text-[#687182] focus:border-[#E5A93B] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label htmlFor="genre-filter" className="sr-only">
          Filter by genre
        </label>
        <select
          id="genre-filter"
          value={genre}
          onChange={(event) => onGenreChange(event.target.value)}
          className="h-10 rounded-lg border border-[#262B36] bg-[#11141A] px-3 text-sm text-[#F3F1EC] focus:border-[#E5A93B] focus:outline-none"
        >
          <option value="">All genres</option>
          {MOVIE_GENRES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <label htmlFor="sort-filter" className="sr-only">
          Sort movies
        </label>
        <select
          id="sort-filter"
          value={sort}
          onChange={(event) => onSortChange(event.target.value)}
          className="h-10 rounded-lg border border-[#262B36] bg-[#11141A] px-3 text-sm text-[#F3F1EC] focus:border-[#E5A93B] focus:outline-none"
        >
          <option value="newest">Newest first</option>
          <option value="rating">Highest rated</option>
          <option value="title">Title (A–Z)</option>
        </select>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}
