import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { MovieFilters } from '../components/MovieFilters.jsx';
import { MovieGrid } from '../components/MovieGrid.jsx';
import { useMovies } from '../hooks/useMovies.js';

export function MoviesPage() {
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);

  const { movies, pagination, isLoading, error, refetch } = useMovies({
    search: debouncedSearch,
    genre,
    sort,
    page,
  });

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleGenreChange = (value) => {
    setGenre(value);
    setPage(1);
  };

  const handleSortChange = (value) => {
    setSort(value);
    setPage(1);
  };

  const handleReset = () => {
    setSearch('');
    setGenre('');
    setSort('newest');
    setPage(1);
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="border-b border-[#262B36] pb-6">
        <h1 className="text-3xl font-bold text-[#F3F1EC] sm:text-4xl">
          Browse films
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9AA3B2]">
          Explore the catalog, filter by genre, save titles to your watchlist, and read community reviews.
        </p>
      </div>

      <MovieFilters
        search={search}
        onSearchChange={handleSearchChange}
        genre={genre}
        onGenreChange={handleGenreChange}
        sort={sort}
        onSortChange={handleSortChange}
        onReset={handleReset}
      />

      <MovieGrid
        movies={movies}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
      />

      {pagination.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-[#262B36] pt-6">
          <p className="text-xs text-[#9AA3B2]">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages || isLoading}
              onClick={() =>
                setPage((prev) => Math.min(pagination.totalPages, prev + 1))
              }
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
