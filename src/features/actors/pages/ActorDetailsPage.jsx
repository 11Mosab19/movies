import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { formatDate } from '../../../shared/utils/formatters.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { isAdminUser } from '../../auth/utils/roleUtils.js';
import { ActorFormModal } from '../components/ActorFormModal.jsx';
import { DeleteActorModal } from '../components/DeleteActorModal.jsx';
import { useActorDetails } from '../hooks/useActorDetails.js';
import { useActorMutations } from '../hooks/useActorMutations.js';

export function ActorDetailsContent({
  actor,
  isAdmin = false,
  onEditClick = null,
  onDeleteClick = null,
  notice = '',
}) {
  const birthDateLabel = formatDate(actor.date_of_birth);
  const movies = Array.isArray(actor.movies) ? actor.movies : [];

  return (
    <article className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={ROUTES.ACTORS}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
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
          <span>Back to actors</span>
        </Link>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onEditClick}
            >
              Edit actor
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={onDeleteClick}
            >
              Delete actor
            </Button>
          </div>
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

      <div className="grid grid-cols-1 gap-8 md:grid-cols-[240px_1fr]">
        <MediaImage
          src={actor.image_url}
          alt={actor.name || 'Actor portrait'}
          variant="actor"
          placeholderLabel={actor.name || 'No photo available'}
          loading="eager"
          className="aspect-square w-full max-w-[240px] rounded-2xl border border-border-subtle"
        />

        <div className="flex flex-col gap-5">
          <div>
            <h1 className="text-3xl font-bold text-ink-primary sm:text-4xl">
              {actor.name}
            </h1>

            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {actor.home_land && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Homeland
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink-primary">
                    {actor.home_land}
                  </dd>
                </div>
              )}

              {birthDateLabel && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Date of birth
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-ink-primary">
                    {birthDateLabel}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <section aria-label="Filmography" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink-primary">
                Filmography ({movies.length})
              </h2>
              <p className="text-xs text-ink-muted">
                Movie cast associations are read-only in this API.
              </p>
            </div>

            {movies.length === 0 ? (
              <EmptyState
                title="No movies linked yet"
                description="This actor does not appear in any linked films yet."
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {movies.map((movie, index) => {
                  const hasMovieId =
                    movie.movie_id !== null &&
                    movie.movie_id !== undefined &&
                    movie.movie_id !== '';

                  const cardBody = (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-primary underline-offset-4 group-hover:underline">
                          {movie.title || 'Untitled film'}
                        </p>
                        {movie.character_name && (
                          <p className="mt-1 truncate text-xs text-ink-muted">
                            as {movie.character_name}
                          </p>
                        )}
                      </div>

                      {movie.role && (
                        <span className="shrink-0 rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-medium capitalize text-ink-primary">
                          {movie.role}
                        </span>
                      )}
                    </div>
                  );

                  return (
                    <li key={`${movie.movie_id ?? movie.title}-${index}`}>
                      {hasMovieId ? (
                        <Link
                          to={ROUTES.movieDetails(movie.movie_id)}
                          className="group block rounded-xl border border-border-subtle bg-surface p-4 transition-colors hover:border-primary"
                        >
                          {cardBody}
                        </Link>
                      ) : (
                        <div className="rounded-xl border border-border-subtle bg-surface p-4">
                          {cardBody}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}

export function ActorDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useContext(AuthContext);
  const isAdmin = isAdminUser(auth);

  const { actor, setActor, isLoading, error, refetch } = useActorDetails(id);
  const {
    isSubmitting,
    isDeleting,
    error: mutationError,
    clearError,
    updateActor,
    deleteActor,
  } = useActorMutations();

  const routeNotice = location.state?.notice || '';
  const [prevRouteNotice, setPrevRouteNotice] = useState(routeNotice);
  const [actionNotice, setActionNotice] = useState(routeNotice);
  if (routeNotice !== prevRouteNotice) {
    setPrevRouteNotice(routeNotice);
    setActionNotice(routeNotice);
  }

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  if (isLoading && (!actor || String(actor.id) !== String(id))) {
    return <Loader label="Loading actor details…" fullScreen />;
  }

  if (error && !actor) {
    return (
      <div className="space-y-4">
        <Link
          to={ROUTES.ACTORS}
          className="inline-flex text-sm font-medium text-ink-muted hover:text-ink-primary"
        >
          Back to actors
        </Link>
        <ErrorMessage
          title="Could not load actor"
          message={error}
          onRetry={refetch}
        />
      </div>
    );
  }

  if (!actor) {
    return null;
  }

  const actorId = actor.id ?? id;

  const handleOpenEdit = () => {
    clearError();
    setActionNotice('');
    setIsEditOpen(true);
  };

  const handleCloseEdit = () => {
    if (isSubmitting) return;
    clearError();
    setIsEditOpen(false);
  };

  const handleUpdateActor = async (payload) => {
    const updated = await updateActor(actorId, payload);
    if (updated?.actor) {
      setActor(updated.actor);
    }
    refetch();
    setIsEditOpen(false);
    setActionNotice('Actor updated successfully.');
  };

  const handleOpenDelete = () => {
    clearError();
    setIsDeleteOpen(true);
  };

  const handleCloseDelete = () => {
    if (isDeleting) return;
    clearError();
    setIsDeleteOpen(false);
  };

  const handleDeleteActor = async () => {
    await deleteActor(actorId);
    setIsDeleteOpen(false);
    navigate(ROUTES.ACTORS, {
      replace: true,
      state: {
        notice: actor.name
          ? `"${actor.name}" has been deleted.`
          : 'Actor deleted successfully.',
      },
    });
  };

  return (
    <>
      {error && (
        <div className="mb-4">
          <ErrorMessage
            title="Could not refresh actor"
            message={error}
            onRetry={refetch}
          />
        </div>
      )}

      <ActorDetailsContent
        actor={actor}
        isAdmin={isAdmin}
        onEditClick={handleOpenEdit}
        onDeleteClick={handleOpenDelete}
        notice={actionNotice}
      />

      {isAdmin && (
        <>
          <ActorFormModal
            isOpen={isEditOpen}
            onClose={handleCloseEdit}
            initialActor={actor}
            onSubmit={handleUpdateActor}
            isSubmitting={isSubmitting}
            error={mutationError}
          />
          <DeleteActorModal
            isOpen={isDeleteOpen}
            actorName={actor.name}
            onClose={handleCloseDelete}
            onConfirm={handleDeleteActor}
            isDeleting={isDeleting}
            error={mutationError}
          />
        </>
      )}
    </>
  );
}
