import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  extractErrorMessage,
  formatDate,
} from '../../../shared/utils/formatters.js';
import { useMyReviews } from '../hooks/useMyReviews.js';
import {
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
  validateReviewInput,
} from '../utils/reviewValidation.js';

function getMovieLinkTarget(item) {
  if (
    item?.movie_id !== null &&
    item?.movie_id !== undefined &&
    item?.movie_id !== ''
  ) {
    return ROUTES.movieDetails(item.movie_id);
  }
  if (typeof item?.movie_title === 'string' && item.movie_title.trim()) {
    return `${ROUTES.MOVIES}?search=${encodeURIComponent(item.movie_title.trim())}`;
  }
  return null;
}

function MyReviewItemCard({ item, onEdit = null, onDelete = null }) {
  const movieHref = getMovieLinkTarget(item);
  const createdLabel = formatDate(item.created_at);
  const updatedLabel = formatDate(item.updated_at);
  const hasDistinctUpdate =
    Boolean(updatedLabel) && updatedLabel !== createdLabel;
  const dateLabel = createdLabel || updatedLabel;
  const movieTitle = item.movie_title || 'Untitled film';
  const canMutate = Boolean(item.id !== null && item.id !== undefined);

  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [rating, setRating] = useState(String(item.rating ?? 8));
  const [reviewText, setReviewText] = useState(item.review || '');
  const [isBusy, setIsBusy] = useState(false);
  const [itemError, setItemError] = useState('');

  const handleOpenEdit = () => {
    setItemError('');
    setIsConfirmingDelete(false);
    setRating(String(item.rating ?? 8));
    setReviewText(item.review || '');
    setIsEditing(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!onEdit || !canMutate || isBusy) return;
    setItemError('');

    const validationError = validateReviewInput(
      { rating, review: reviewText },
      { emptyReviewMessage: 'Review text cannot be empty.' }
    );
    if (validationError) {
      setItemError(validationError);
      return;
    }

    setIsBusy(true);
    try {
      await onEdit(item.id, {
        rating: Number(rating),
        review: reviewText.trim(),
      });
      setIsEditing(false);
    } catch (err) {
      setItemError(extractErrorMessage(err, 'Could not update review.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !canMutate || isBusy) return;
    setItemError('');
    setIsBusy(true);
    try {
      await onDelete(item.id);
      setIsConfirmingDelete(false);
    } catch (err) {
      setItemError(extractErrorMessage(err, 'Could not delete review.'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-start">
      {movieHref ? (
        <Link
          to={movieHref}
          className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border-subtle"
        >
          <MediaImage
            src={item.poster_url}
            alt={movieTitle}
            variant="poster"
            placeholderLabel={movieTitle}
            className="h-full w-full"
          />
        </Link>
      ) : (
        <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-border-subtle">
          <MediaImage
            src={item.poster_url}
            alt={movieTitle}
            variant="poster"
            placeholderLabel={movieTitle}
            className="h-full w-full"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {movieHref ? (
              <Link
                to={movieHref}
                className="text-base font-semibold text-ink-primary underline-offset-4 hover:underline"
              >
                {movieTitle}
              </Link>
            ) : (
              <h2 className="text-base font-semibold text-ink-primary">
                {movieTitle}
              </h2>
            )}

            {dateLabel && (
              <p className="mt-0.5 text-xs text-ink-muted">
                Reviewed on {dateLabel}
                {hasDistinctUpdate ? ` (Updated ${updatedLabel})` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <RatingBadge rating={item.rating} allowZero />
            {canMutate && onEdit && !isEditing && !isConfirmingDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleOpenEdit}
                disabled={isBusy}
              >
                Edit
              </Button>
            )}
            {canMutate && onDelete && !isEditing && !isConfirmingDelete && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setItemError('');
                  setIsConfirmingDelete(true);
                }}
                disabled={isBusy}
              >
                Delete
              </Button>
            )}
          </div>
        </div>

        {itemError && (
          <ErrorMessage title="Review action failed" message={itemError} />
        )}

        {isConfirmingDelete && canMutate && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/35 bg-danger/10 p-3">
            <p className="text-xs font-medium text-danger-ink">
              Delete this review permanently?
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsConfirmingDelete(false)}
                disabled={isBusy}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                isLoading={isBusy}
              >
                Confirm delete
              </Button>
            </div>
          </div>
        )}

        {isEditing ? (
          <form onSubmit={handleSave} noValidate className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-ink-muted">
                Rating (0–10)
              </label>
              <input
                type="number"
                min={REVIEW_RATING_MIN}
                max={REVIEW_RATING_MAX}
                step="0.1"
                value={rating}
                disabled={isBusy}
                onChange={(event) => setRating(event.target.value)}
                className="w-24 rounded-md border border-border-subtle bg-surface-input px-2.5 py-1 text-sm text-ink-primary focus:border-primary focus:outline-none"
              />
            </div>
            <textarea
              rows={3}
              maxLength={REVIEW_TEXT_MAX_LENGTH}
              value={reviewText}
              disabled={isBusy}
              onChange={(event) => setReviewText(event.target.value)}
              className="w-full rounded-lg border border-border-subtle bg-surface-input p-3 text-sm text-ink-primary focus:border-primary focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setItemError('');
                  setIsEditing(false);
                }}
                disabled={isBusy}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={isBusy}>
                Save changes
              </Button>
            </div>
          </form>
        ) : (
          item.review && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-primary/90">
              {item.review}
            </p>
          )
        )}

        {movieHref && (
          <div className="pt-1">
            <Link
              to={movieHref}
              className="inline-flex text-xs font-medium text-ink-muted underline-offset-4 transition-colors hover:text-ink-primary hover:underline"
            >
              View movie details
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}

export function MyReviewsContent({
  reviews = [],
  isLoading = false,
  error = '',
  onRetry = null,
  onEdit = null,
  onDelete = null,
}) {
  const safeReviews = Array.isArray(reviews) ? reviews.filter(Boolean) : [];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary">My Reviews</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Reviews you have posted across ScreenLog films.
          </p>
        </div>

        {!isLoading && !error && safeReviews.length > 0 && (
          <p className="text-xs font-medium text-ink-muted">
            {safeReviews.length}{' '}
            {safeReviews.length === 1 ? 'review' : 'reviews'}
          </p>
        )}
      </div>

      {isLoading ? (
        <Loader label="Loading your reviews…" />
      ) : error ? (
        <ErrorMessage
          title="Could not load your reviews"
          message={error}
          onRetry={onRetry}
        />
      ) : safeReviews.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Browse the catalog and post a review on any film to see it here."
          action={
            <Link
              to={ROUTES.MOVIES}
              className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Explore movies
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {safeReviews.map((item, index) => (
            <MyReviewItemCard
              key={item.id ?? `${item.movie_title || 'review'}-${index}`}
              item={item}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function MyReviewsPage() {
  const { reviews, isLoading, error, refetch, editReview, removeReview } =
    useMyReviews();

  return (
    <MyReviewsContent
      reviews={reviews}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      onEdit={editReview}
      onDelete={removeReview}
    />
  );
}
