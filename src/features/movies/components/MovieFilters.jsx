import { Button } from '../../../shared/components/Button.jsx';
import { MOVIE_CATEGORIES } from '../../../shared/utils/constants.js';

export function MovieFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories = MOVIE_CATEGORIES,
  onReset,
}) {
  const categoryOptions =
    Array.isArray(categories) && categories.length > 0
      ? categories
      : MOVIE_CATEGORIES;
  const hasActiveFilters = Boolean(search || category);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#262B36] bg-[#171A21] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
            placeholder="Search movies by title…"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-10 w-full rounded-lg border border-[#262B36] bg-[#11141A] pl-9 pr-3.5 text-sm text-[#F3F1EC] placeholder:text-[#687182] focus:border-[#E5A93B] focus:outline-none"
          />
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Clear filters
          </Button>
        )}
      </div>

      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Filter by category"
      >
        <button
          type="button"
          aria-pressed={!category}
          onClick={() => onCategoryChange('')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            !category
              ? 'bg-[#E5A93B] text-[#0F1115]'
              : 'border border-[#262B36] bg-[#11141A] text-[#9AA3B2] hover:text-[#F3F1EC]'
          }`}
        >
          All
        </button>

        {categoryOptions.map((item) => {
          const isSelected = category.toLowerCase() === item.toLowerCase();
          return (
            <button
              key={item}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onCategoryChange(isSelected ? '' : item)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                isSelected
                  ? 'bg-[#E5A93B] text-[#0F1115]'
                  : 'border border-[#262B36] bg-[#11141A] text-[#9AA3B2] hover:text-[#F3F1EC]'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );
}
