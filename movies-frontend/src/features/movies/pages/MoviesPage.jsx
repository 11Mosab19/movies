import { useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { isAdminUser } from '../../auth/utils/roleUtils.js';
import { DEFAULT_MOVIES_LIMIT } from '../api/moviesApi.js';
import { MovieFilters } from '../components/MovieFilters.jsx';
import { MovieFormModal } from '../components/MovieFormModal.jsx';
import { MovieGrid } from '../components/MovieGrid.jsx';
import {
  buildMoviesFilterKey,
  getNextPageNumber,
  getPreviousPageNumber,
  hasVisiblePagination,
  resolveActivePage,
} from '../hooks/moviesQuery.js';
import { useMovieMutations } from '../hooks/useMovieMutations.js';
import { useMovies } from '../hooks/useMovies.js';

export function MoviesExplorer({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  onReset,
  movies,
  pagination,
  isLoading,
  error,
  onRetry,
  onPreviousPage,
  onNextPage,
  isAdmin = false,
  onOpenCreateModal = null,
  notice = '',
  noticeTone = 'success',
}) {
  const hasActiveFilters = Boolean(search.trim() || category);
  const showPagination = !error && hasVisiblePagination(pagination);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl">
            Browse films
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Explore the catalog, filter by category, save titles to your watchlist, and read community reviews.
          </p>
        </div>

        {isAdmin && (
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onOpenCreateModal}
            className="shrink-0 self-start sm:self-auto"
          >
            Add movie
          </Button>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            noticeTone === 'warning'
              ? 'border-warning/40 bg-warning/10 text-warning-ink'
              : 'border-success/40 bg-success/10 text-success-ink'
          }`}
        >
          {notice}
        </p>
      )}

      <MovieFilters
        search={search}
        onSearchChange={onSearchChange}
        category={category}
        onCategoryChange={onCategoryChange}
        onReset={onReset}
      />

      <MovieGrid
        movies={movies}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onReset}
      />

      {showPagination && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-6">
          <p className="text-xs text-ink-muted">
            Page {pagination.page} of {pagination.total_pages} ({pagination.total}{' '}
            {pagination.total === 1 ? 'film' : 'films'})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={onPreviousPage}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.total_pages || isLoading}
              onClick={onNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function MoviesPage() {
  const auth = useContext(AuthContext);
  const isAdmin = isAdminUser(auth);
  const navigate = useNavigate();
  const location = useLocation();

  const routeNotice = location.state?.notice || '';
  const routeNoticeTone = location.state?.noticeTone || 'success';
  const [prevRouteNotice, setPrevRouteNotice] = useState(routeNotice);
  const [actionNotice, setActionNotice] = useState(routeNotice);
  const [noticeTone, setNoticeTone] = useState(routeNoticeTone);
  if (routeNotice !== prevRouteNotice) {
    setPrevRouteNotice(routeNotice);
    setActionNotice(routeNotice);
    setNoticeTone(routeNoticeTone);
  }

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [partialCreate, setPartialCreate] = useState(null);
  const {
    isSubmitting,
    error: mutationError,
    clearError,
    createMovieWithCast,
    retryActorLinking,
  } = useMovieMutations();

  const [searchParams, setSearchParams] = useSearchParams();
  const querySearch = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? '';

  const [search, setSearch] = useState(querySearch);
  const [prevQuerySearch, setPrevQuerySearch] = useState(querySearch);

  if (querySearch !== prevQuerySearch) {
    setPrevQuerySearch(querySearch);
    if (querySearch.trim() !== search.trim()) {
      setSearch(querySearch);
    }
  }

  const debouncedSearch = useDebounce(search, 350);
  const activeSearch =
    search === querySearch
      ? querySearch
      : search.trim()
        ? debouncedSearch
        : '';

  useEffect(() => {
    if (search !== debouncedSearch && search.trim() !== '') {
      return;
    }

    const normalizedActive = activeSearch.trim();
    const normalizedQuery = querySearch.trim();
    if (normalizedActive === normalizedQuery) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    if (normalizedActive) {
      nextParams.set('search', normalizedActive);
    } else {
      nextParams.delete('search');
    }
    setSearchParams(nextParams, { replace: true });
  }, [
    activeSearch,
    debouncedSearch,
    querySearch,
    search,
    searchParams,
    setSearchParams,
  ]);

  const filterKey = buildMoviesFilterKey(activeSearch, category);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const currentPage = resolveActivePage(pageState, filterKey);

  const { movies, pagination, isLoading, error, refetch } = useMovies({
    search: activeSearch,
    category,
    page: currentPage,
    limit: DEFAULT_MOVIES_LIMIT,
  });

  const handleCategoryChange = (nextCategory) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory) {
      nextParams.set('category', nextCategory);
    } else {
      nextParams.delete('category');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleReset = () => {
    setSearch('');
    setPageState({ key: buildMoviesFilterKey('', ''), page: 1 });
    if (searchParams.has('search') || searchParams.has('category')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('search');
      nextParams.delete('category');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handlePreviousPage = () => {
    if (currentPage <= 1 || isLoading) return;
    setPageState({
      key: filterKey,
      page: getPreviousPageNumber(currentPage),
    });
  };

  const handleNextPage = () => {
    if (currentPage >= pagination.total_pages || isLoading) return;
    setPageState({
      key: filterKey,
      page: getNextPageNumber(currentPage, pagination.total_pages),
    });
  };

  const handleOpenCreateModal = () => {
    clearError();
    setPartialCreate(null);
    setActionNotice('');
    setNoticeTone('success');
    setIsCreateModalOpen(true);
  };

  const handleFinishPartialCreate = () => {
    if (isSubmitting || !partialCreate) return;
    const savedId = partialCreate.movieId;
    const failedNames = (partialCreate.failedActors ?? [])
      .map((actor) => actor.name || `Actor #${actor.actor_id}`)
      .join(', ');
    const warningMessage = failedNames
      ? `Movie was saved, but failed to link: ${failedNames}.`
      : 'Movie was saved, though some cast members could not be linked.';

    clearError();
    setPartialCreate(null);
    setIsCreateModalOpen(false);

    if (savedId !== null && savedId !== undefined) {
      navigate(`${ROUTES.MOVIES}/${encodeURIComponent(savedId)}`, {
        state: { notice: warningMessage, noticeTone: 'warning' },
      });
      return;
    }

    setNoticeTone('warning');
    setActionNotice(warningMessage);
    refetch();
  };

  const handleCloseCreateModal = () => {
    if (isSubmitting) return;
    if (partialCreate) {
      handleFinishPartialCreate();
      return;
    }
    clearError();
    setIsCreateModalOpen(false);
  };

  const handleCreateMovie = async (payload, submissionMeta = {}) => {
    const result = await createMovieWithCast({
      formData: submissionMeta.formData ?? payload,
      title: submissionMeta.title ?? '',
      selectedActors: submissionMeta.selectedActors ?? [],
    });

    if (!result) return;

    if (result.status === 'partial_failure') {
      setPartialCreate({ mode: 'create', ...result });
      refetch();
      return;
    }

    setPartialCreate(null);
    setIsCreateModalOpen(false);

    if (result.movieId !== null && result.movieId !== undefined) {
      navigate(`${ROUTES.MOVIES}/${encodeURIComponent(result.movieId)}`, {
        state: {
          notice:
            result.linkedActors?.length > 0
              ? 'Movie created and cast members linked.'
              : 'Movie created successfully.',
          noticeTone: 'success',
        },
      });
      return;
    }

    setNoticeTone('success');
    setActionNotice(
      result.linkedActors?.length > 0
        ? 'Movie created and cast members linked.'
        : 'Movie created successfully.'
    );
    refetch();
  };

  const handleRetryPartialActors = async () => {
    if (isSubmitting || !partialCreate) return;

    const retryResult = await retryActorLinking({
      movieId: partialCreate.movieId,
      title: partialCreate.title,
      failedActors: partialCreate.failedActors,
    });

    if (!retryResult) return;

    if (retryResult.status === 'partial_failure') {
      setPartialCreate((prev) => ({
        ...(prev ?? { mode: 'create' }),
        ...retryResult,
        linkedActors: [
          ...(prev?.linkedActors ?? []),
          ...(retryResult.linkedActors ?? []),
        ],
      }));
      return;
    }

    const resolvedId = retryResult.movieId ?? partialCreate.movieId;
    setPartialCreate(null);
    setIsCreateModalOpen(false);

    if (resolvedId !== null && resolvedId !== undefined) {
      navigate(`${ROUTES.MOVIES}/${encodeURIComponent(resolvedId)}`, {
        state: {
          notice: 'Movie created and all cast members linked.',
          noticeTone: 'success',
        },
      });
      return;
    }

    setNoticeTone('success');
    setActionNotice('Movie created and all cast members linked.');
    refetch();
  };

  return (
    <>
      <MoviesExplorer
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={handleCategoryChange}
        onReset={handleReset}
        movies={movies}
        pagination={pagination}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        onPreviousPage={handlePreviousPage}
        onNextPage={handleNextPage}
        isAdmin={isAdmin}
        onOpenCreateModal={handleOpenCreateModal}
        notice={actionNotice}
        noticeTone={noticeTone}
      />

      {isAdmin && (
        <MovieFormModal
          isOpen={isCreateModalOpen}
          onClose={handleCloseCreateModal}
          onSubmit={handleCreateMovie}
          isSubmitting={isSubmitting}
          error={mutationError}
          partialFailure={partialCreate}
          onRetryPartial={handleRetryPartialActors}
          onFinishPartial={handleFinishPartialCreate}
        />
      )}
    </>
  );
}
