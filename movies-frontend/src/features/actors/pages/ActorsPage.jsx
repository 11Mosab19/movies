import { useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { ROUTES } from '../../../shared/utils/constants.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { isAdminUser } from '../../auth/utils/roleUtils.js';
import { ActorFormModal } from '../components/ActorFormModal.jsx';
import { ActorGrid } from '../components/ActorGrid.jsx';
import { useActorMutations } from '../hooks/useActorMutations.js';
import { useActors } from '../hooks/useActors.js';

export function ActorsDirectory({
  search,
  onSearchChange,
  onClearSearch,
  actors,
  isLoading,
  error,
  onRetry,
  isAdmin = false,
  onOpenCreateModal = null,
  notice = '',
}) {
  const hasActiveSearch = Boolean(search.trim());

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl">
            Actors
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Browse cast profiles, search by actor name, and explore filmographies.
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
            Add actor
          </Button>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-4 py-2.5 text-sm text-success-ink"
        >
          {notice}
        </p>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="actor-search" className="sr-only">
            Search actors
          </label>
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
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
            id="actor-search"
            type="search"
            placeholder="Search actors by name…"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-10 w-full rounded-lg border border-border-subtle bg-surface-input pl-9 pr-3.5 text-sm text-ink-primary placeholder:text-ink-muted/70 focus:border-primary focus:outline-none"
          />
        </div>

        {hasActiveSearch && (
          <Button variant="ghost" size="sm" onClick={onClearSearch}>
            Clear search
          </Button>
        )}
      </div>

      <ActorGrid
        actors={actors}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        hasActiveSearch={hasActiveSearch}
        onClearSearch={onClearSearch}
      />
    </section>
  );
}

export function ActorsPage() {
  const auth = useContext(AuthContext);
  const isAdmin = isAdminUser(auth);
  const navigate = useNavigate();
  const location = useLocation();

  const routeNotice = location.state?.notice || '';
  const [prevRouteNotice, setPrevRouteNotice] = useState(routeNotice);
  const [actionNotice, setActionNotice] = useState(routeNotice);
  if (routeNotice !== prevRouteNotice) {
    setPrevRouteNotice(routeNotice);
    setActionNotice(routeNotice);
  }

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const {
    isSubmitting,
    error: mutationError,
    clearError,
    createActor,
  } = useActorMutations();

  const [searchParams, setSearchParams] = useSearchParams();
  const queryName = searchParams.get('name') ?? '';

  const [search, setSearch] = useState(queryName);
  const [prevQueryName, setPrevQueryName] = useState(queryName);
  if (queryName !== prevQueryName) {
    setPrevQueryName(queryName);
    if (queryName.trim() !== search.trim()) {
      setSearch(queryName);
    }
  }

  const debouncedSearch = useDebounce(search, 350);
  const activeSearch =
    search === queryName
      ? queryName
      : search.trim()
        ? debouncedSearch
        : '';

  useEffect(() => {
    if (search !== debouncedSearch && search.trim() !== '') {
      return;
    }

    const normalizedActive = activeSearch.trim();
    const normalizedQuery = queryName.trim();
    if (normalizedActive === normalizedQuery) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    if (normalizedActive) {
      nextParams.set('name', normalizedActive);
    } else {
      nextParams.delete('name');
    }
    setSearchParams(nextParams, { replace: true });
  }, [
    activeSearch,
    debouncedSearch,
    queryName,
    search,
    searchParams,
    setSearchParams,
  ]);

  const { actors, isLoading, error, refetch } = useActors({
    name: activeSearch,
  });

  const handleClearSearch = () => {
    setSearch('');
    if (searchParams.has('name')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('name');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handleOpenCreateModal = () => {
    clearError();
    setActionNotice('');
    setIsCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    if (isSubmitting) return;
    clearError();
    setIsCreateModalOpen(false);
  };

  const handleCreateActor = async (payload) => {
    const created = await createActor(payload);
    setIsCreateModalOpen(false);

    if (created?.id !== null && created?.id !== undefined) {
      navigate(ROUTES.actorDetails(created.id), {
        state: { notice: 'Actor created successfully.' },
      });
      return;
    }

    setActionNotice('Actor created successfully.');
    refetch();
  };

  return (
    <>
      <ActorsDirectory
        search={search}
        onSearchChange={setSearch}
        onClearSearch={handleClearSearch}
        actors={actors}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        isAdmin={isAdmin}
        onOpenCreateModal={handleOpenCreateModal}
        notice={actionNotice}
      />

      {isAdmin && (
        <ActorFormModal
          isOpen={isCreateModalOpen}
          onClose={handleCloseCreateModal}
          onSubmit={handleCreateActor}
          isSubmitting={isSubmitting}
          error={mutationError}
        />
      )}
    </>
  );
}
