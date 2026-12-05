import { useId, useRef, useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import {
  REVIEW_RATING_MAX,
  REVIEW_RATING_MIN,
  REVIEW_TEXT_MAX_LENGTH,
  validateReviewInput,
} from '../utils/reviewValidation.js';

const RATING_SCALE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function ReviewForm({ onSubmit }) {
  const exactRatingId = useId();
  const [rating, setRating] = useState('8');
  const [reviewText, setReviewText] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const numericRating = Number(rating);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setError('');

    const validationError = validateReviewInput({
      rating,
      review: reviewText,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit({
        rating: Number(rating),
        review: reviewText.trim(),
      });
      setReviewText('');
      setRating('8');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not post review.'));
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-border-subtle bg-surface p-5"
    >
      <h3 className="text-base font-semibold text-ink-primary">Write a review</h3>

      {error && (
        <div className="mt-3">
          <ErrorMessage title="Could not post review" message={error} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm text-ink-muted">Your rating (0–10)</span>
        <div
          className="flex flex-wrap items-center gap-1"
          role="radiogroup"
          aria-label="Rating out of 10"
        >
          {RATING_SCALE.map((value) => {
            const active = Number.isFinite(numericRating) && numericRating === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${value} out of 10`}
                disabled={isSubmitting}
                onClick={() => setRating(String(value))}
                className={`h-7 min-w-7 rounded px-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'border border-border-subtle bg-surface-input text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <label
            htmlFor={exactRatingId}
            className="text-xs text-ink-muted"
          >
            Exact:
          </label>
          <input
            id={exactRatingId}
            name="rating"
            type="number"
            min={REVIEW_RATING_MIN}
            max={REVIEW_RATING_MAX}
            step="0.1"
            value={rating}
            disabled={isSubmitting}
            onChange={(event) => setRating(event.target.value)}
            aria-label="Exact rating out of 10"
            className="h-7 w-16 rounded border border-border-subtle bg-surface-input px-2 text-xs text-ink-primary focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="review-text" className="sr-only">
          Review
        </label>
        <textarea
          id="review-text"
          rows={3}
          maxLength={REVIEW_TEXT_MAX_LENGTH}
          placeholder="Share what stood out about the film…"
          value={reviewText}
          disabled={isSubmitting}
          onChange={(event) => setReviewText(event.target.value)}
          className="w-full rounded-lg border border-border-subtle bg-surface-input p-3 text-sm text-ink-primary placeholder:text-ink-muted/70 focus:border-primary focus:outline-none"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <span className="text-xs text-ink-muted">
          {reviewText.length} / {REVIEW_TEXT_MAX_LENGTH}
        </span>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Post review
        </Button>
      </div>
    </form>
  );
}
