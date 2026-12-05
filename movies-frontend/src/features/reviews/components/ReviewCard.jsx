import { useId, useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import {
  extractErrorMessage,
  getInitials,
} from '../../../shared/utils/formatters.js';
import {
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
  validateReviewInput,
} from '../utils/reviewValidation.js';

export function ReviewCard({
  review,
  reviewId = null,
  isOwner = false,
  onEdit,
  onDelete,
}) {
  const ratingInputId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [rating, setRating] = useState(String(review.rating ?? 8));
  const [reviewText, setReviewText] = useState(review.review || '');
  const [isBusy, setIsBusy] = useState(false);
  const [cardError, setCardError] = useState('');

  const authorName = review.user_name || 'Member';
  const canMutate = Boolean(isOwner && reviewId);

  const handleOpenEdit = () => {
    setCardError('');
    setIsConfirmingDelete(false);
    setRating(String(review.rating ?? 8));
    setReviewText(review.review || '');
    setIsEditing(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!onEdit || !reviewId || isBusy) return;
    setCardError('');

    const validationError = validateReviewInput(
      { rating, review: reviewText },
      { emptyReviewMessage: 'Review text cannot be empty.' }
    );
    if (validationError) {
      setCardError(validationError);
      return;
    }

    setIsBusy(true);
    try {
      await onEdit(reviewId, {
        rating: Number(rating),
        review: reviewText.trim(),
      });
      setIsEditing(false);
    } catch (err) {
      setCardError(extractErrorMessage(err, 'Could not update review.'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !reviewId || isBusy) return;
    setCardError('');
    setIsBusy(true);
    try {
      await onDelete(reviewId);
      setIsConfirmingDelete(false);
    } catch (err) {
      setCardError(extractErrorMessage(err, 'Could not delete review.'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <article className="rounded-xl border border-border-subtle bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary">
            {getInitials(authorName)}
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-primary">{authorName}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RatingBadge rating={review.rating} allowZero />
          {canMutate && !isEditing && !isConfirmingDelete && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleOpenEdit}
                disabled={isBusy}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setCardError('');
                  setIsConfirmingDelete(true);
                }}
                disabled={isBusy}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {cardError && (
        <div className="mt-3">
          <ErrorMessage title="Review action failed" message={cardError} />
        </div>
      )}

      {isConfirmingDelete && canMutate && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/35 bg-danger/10 p-3">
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
        <form onSubmit={handleSave} noValidate className="mt-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor={ratingInputId}
              className="text-xs font-medium text-ink-muted"
            >
              Rating (0–10)
            </label>
            <input
              id={ratingInputId}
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
                setCardError('');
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
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-primary/90">
          {review.review}
        </p>
      )}
    </article>
  );
}
