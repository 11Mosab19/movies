import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  extractErrorMessage,
  formatDate,
  formatRating,
} from '../../../shared/utils/formatters.js';
import { AuthContext } from '../../auth/context/AuthContext.js';
import { isAdminUser } from '../../auth/utils/roleUtils.js';
import { ReviewsSection } from '../../reviews/components/ReviewsSection.jsx';
import { WatchlistButton } from '../../watchlist/components/WatchlistButton.jsx';
import { useWatchlist } from '../../watchlist/hooks/useWatchlist.js';
import { DeleteMovieModal } from '../components/DeleteMovieModal.jsx';
import { MovieDetailsCastSection } from '../components/MovieDetailsCastSection.jsx';
import { MovieFormModal } from '../components/MovieFormModal.jsx';
import { useMovieDetails } from '../hooks/useMovieDetails.js';
import { useMovieMutations } from '../hooks/useMovieMutations.js';

export function MovieDetailsContent({
  movie,
  movieId,
  isInWatchlist,
  onToggleWatchlist,
  isAdmin = false,
  onEditClick = null,
  onDeleteClick = null,
  onReviewsMutated = null,
  notice = '',
  noticeTone = 'success',
  isMutatingCast = false,
  castError = '',
  onClearCastError = null,
  onAddCastMember = null,
  onUpdateCastMember = null,
  onRemoveCastMember = null,
  castInitialSearchResults = [],
  searchActors,
}) {
  const releaseDateLabel = formatDate(movie.release_date);
  const actors = Array.isArray(movie.actors) ? movie.actors : [];

  return (
    <article>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={ROUTES.MOVIES}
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
          <span>Back to movies</span>
        </Link>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onEditClick}
            >
              Edit movie
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={onDeleteClick}
            >
              Delete movie
            </Button>
          </div>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
            noticeTone === 'warning'
              ? 'border-warning/40 bg-warning/10 text-warning-ink'
              : 'border-success/40 bg-success/10 text-success-ink'
          }`}
        >
          {notice}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-[260px_1fr]">
        <MediaImage
          src={movie.poster_url}
          alt={movie.title || 'Movie poster'}
          variant="poster"
          placeholderLabel="No poster available"
          loading="eager"
          className="aspect-2/3 w-full max-w-[260px] rounded-xl border border-border-subtle"
        />

        <div className="flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <RatingBadge rating={movie.imdb_rating} />
              <span className="text-xs text-ink-muted">
                ScreenLog: {formatRating(movie.internal_rating)}
              </span>
              {releaseDateLabel && (
                <span className="text-sm text-ink-muted">
                  {releaseDateLabel}
                </span>
              )}
              {movie.status && (
                <span className="text-xs capitalize text-ink-muted">
                  {movie.status}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-bold text-ink-primary sm:text-4xl">
              {movie.title}
            </h1>

            {movie.producer_name && (
              <p className="mt-2 text-sm text-ink-muted">
                Produced by{' '}
                <span className="font-medium text-ink-primary">
                  {movie.producer_name}
                </span>
              </p>
            )}
          </div>

          {movie.category && (
            <div className="flex flex-wrap gap-2">
              <span className="rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary">
                {movie.category}
              </span>
            </div>
          )}

          {movie.story_line ? (
            <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
              {movie.story_line}
            </p>
          ) : null}

          <MovieDetailsCastSection
            actors={actors}
            isAdmin={isAdmin}
            isMutatingCast={isMutatingCast}
            castError={castError}
            onClearCastError={onClearCastError}
            onAddCastMember={onAddCastMember}
            onUpdateCastMember={onUpdateCastMember}
            onRemoveCastMember={onRemoveCastMember}
            initialSearchResults={castInitialSearchResults}
            searchActors={searchActors}
          />

          <div className="pt-1">
            <WatchlistButton
              movieId={movieId}
              isSaved={isInWatchlist}
              onToggle={onToggleWatchlist}
            />
          </div>
        </div>
      </div>

      <ReviewsSection
        key={movieId}
        movieId={movieId}
        onReviewsMutated={onReviewsMutated}
      />
    </article>
  );
}

export function MovieDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useContext(AuthContext);
  const isAdmin = isAdminUser(auth);

  const { movie, setMovie, isLoading, error, refetch } = useMovieDetails(id);
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  const {
    isSubmitting,
    isDeleting,
    error: mutationError,
    clearError,
    updateMovie,
    deleteMovie,
    addActorToMovie,
    updateMovieActor,
    removeActorFromMovie,
    syncMovieCast,
    retryCastOperations,
  } = useMovieMutations();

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

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [partialEditCast, setPartialEditCast] = useState(null);
  const [castError, setCastError] = useState('');

  if (isLoading && (!movie || String(movie.id) !== String(id))) {
    return <Loader label="Loading movie details…" fullScreen />;
  }

  if (error && !movie) {
    return (
      <div className="space-y-4">
        <Link
          to={ROUTES.MOVIES}
          className="inline-flex text-sm font-medium text-ink-muted hover:text-ink-primary"
        >
          Back to movies
        </Link>
        <ErrorMessage
          title="Could not load movie"
          message={error}
          onRetry={refetch}
        />
      </div>
    );
  }

  if (!movie) {
    return null;
  }

  const movieId = movie.id ?? id;

  const handleOpenEdit = () => {
    clearError();
    setCastError('');
    setPartialEditCast(null);
    setActionNotice('');
    setNoticeTone('success');
    setIsEditOpen(true);
  };

  const handleFinishPartialEdit = () => {
    if (isSubmitting) return;
    clearError();
    setPartialEditCast(null);
    setIsEditOpen(false);
    setNoticeTone('warning');
    setActionNotice(
      'Movie changes were saved, while some cast updates could not be applied.'
    );
    refetch();
  };

  const handleCloseEdit = () => {
    if (isSubmitting) return;
    if (partialEditCast) {
      handleFinishPartialEdit();
      return;
    }
    clearError();
    setIsEditOpen(false);
  };

  const handleUpdateMovie = async (payload, submissionMeta = {}) => {
    const hasMovieChanges = submissionMeta.hasMovieChanges !== false;
    const hasCastChanges = Boolean(submissionMeta.castDiff?.hasChanges);

    if (hasMovieChanges) {
      const updated = await updateMovie(movieId, payload);
      if (updated?.movie) {
        setMovie(updated.movie);
      }
    }

    if (hasCastChanges) {
      const castResult = await syncMovieCast({
        movieId,
        initialCast: submissionMeta.initialCast ?? [],
        currentCast: submissionMeta.selectedActors ?? [],
      });

      refetch();

      if (castResult?.hasFailures) {
        setPartialEditCast({
          mode: 'edit',
          movieId,
          title: submissionMeta.title || movie.title,
          failedOperations: castResult.failedOperations,
          succeededOperations: castResult.succeededOperations,
        });
        return;
      }
    } else {
      refetch();
    }

    setPartialEditCast(null);
    setIsEditOpen(false);
    setNoticeTone('success');
    setActionNotice('Movie updated successfully.');
  };

  const handleRetryPartialEditCast = async () => {
    if (isSubmitting || !partialEditCast) return;

    const retryResult = await retryCastOperations({
      movieId: partialEditCast.movieId,
      operations: partialEditCast.failedOperations,
    });

    refetch();

    if (retryResult?.hasFailures) {
      setPartialEditCast((prev) => ({
        ...(prev ?? { mode: 'edit' }),
        failedOperations: retryResult.failedOperations,
      }));
      return;
    }

    setPartialEditCast(null);
    setIsEditOpen(false);
    setNoticeTone('success');
    setActionNotice('Movie updated successfully.');
  };

  const handleOpenDelete = () => {
    clearError();
    setCastError('');
    setIsDeleteOpen(true);
  };

  const handleCloseDelete = () => {
    if (isDeleting) return;
    clearError();
    setIsDeleteOpen(false);
  };

  const handleDeleteMovie = async () => {
    await deleteMovie(movieId);
    setIsDeleteOpen(false);
    navigate(ROUTES.MOVIES, {
      replace: true,
      state: {
        notice: movie.title
          ? `"${movie.title}" has been deleted.`
          : 'Movie deleted successfully.',
      },
    });
  };

  const handleAddCastMember = async (castPayload) => {
    setCastError('');
    try {
      await addActorToMovie(movieId, castPayload);
      await refetch();
      setNoticeTone('success');
      setActionNotice('Actor added to movie cast.');
    } catch (err) {
      setCastError(extractErrorMessage(err, 'Could not add actor to movie.'));
      throw err;
    }
  };

  const handleUpdateCastMember = async (actorId, castPayload) => {
    setCastError('');
    try {
      await updateMovieActor(movieId, actorId, castPayload);
      await refetch();
      setNoticeTone('success');
      setActionNotice('Cast member updated.');
    } catch (err) {
      setCastError(extractErrorMessage(err, 'Could not update cast role.'));
      throw err;
    }
  };

  const handleRemoveCastMember = async (actorId) => {
    setCastError('');
    try {
      await removeActorFromMovie(movieId, actorId);
      await refetch();
      setNoticeTone('success');
      setActionNotice('Actor removed from movie cast.');
    } catch (err) {
      setCastError(
        extractErrorMessage(err, 'Could not remove actor from movie.')
      );
      throw err;
    }
  };

  return (
    <>
      {error && (
        <div className="mb-4">
          <ErrorMessage
            title="Could not refresh movie"
            message={error}
            onRetry={refetch}
          />
        </div>
      )}

      <MovieDetailsContent
        movie={movie}
        movieId={movieId}
        isInWatchlist={isInWatchlist(movieId)}
        onToggleWatchlist={toggleWatchlist}
        isAdmin={isAdmin}
        onEditClick={handleOpenEdit}
        onDeleteClick={handleOpenDelete}
        onReviewsMutated={refetch}
        notice={actionNotice}
        noticeTone={noticeTone}
        isMutatingCast={isSubmitting}
        castError={castError}
        onClearCastError={() => setCastError('')}
        onAddCastMember={handleAddCastMember}
        onUpdateCastMember={handleUpdateCastMember}
        onRemoveCastMember={handleRemoveCastMember}
      />

      {isAdmin && (
        <>
          <MovieFormModal
            isOpen={isEditOpen}
            onClose={handleCloseEdit}
            initialMovie={movie}
            onSubmit={handleUpdateMovie}
            isSubmitting={isSubmitting}
            error={mutationError}
            partialFailure={partialEditCast}
            onRetryPartial={handleRetryPartialEditCast}
            onFinishPartial={handleFinishPartialEdit}
          />
          <DeleteMovieModal
            isOpen={isDeleteOpen}
            movieTitle={movie.title}
            onClose={handleCloseDelete}
            onConfirm={handleDeleteMovie}
            isDeleting={isDeleting}
            error={mutationError}
          />
        </>
      )}
    </>
  );
}
