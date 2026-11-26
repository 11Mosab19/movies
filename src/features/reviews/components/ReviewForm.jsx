import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';

const RATING_SCALE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function ReviewForm({ onSubmit }) {
  const [rating, setRating] = useState(8);
  const [reviewText, setReviewText] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!reviewText.trim()) {
      setError('Write a review before posting.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        rating: Number(rating),
        review: reviewText.trim(),
      });
      setReviewText('');
      setRating(8);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not post review.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#262B36] bg-[#171A21] p-5"
    >
      <h3 className="text-base font-semibold text-[#F3F1EC]">Write a review</h3>

      {error && (
        <div className="mt-3">
          <ErrorMessage title="Could not post review" message={error} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm text-[#9AA3B2]">Your rating (0–10)</span>
        <div
          className="flex flex-wrap items-center gap-1"
          role="radiogroup"
          aria-label="Rating out of 10"
        >
          {RATING_SCALE.map((value) => {
            const active = rating === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${value} out of 10`}
                onClick={() => setRating(value)}
                className={`h-7 min-w-7 rounded px-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E5A93B] text-[#0F1115]'
                    : 'border border-[#262B36] bg-[#11141A] text-[#9AA3B2] hover:text-[#F3F1EC]'
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="review-text" className="sr-only">
          Review
        </label>
        <textarea
          id="review-text"
          rows={3}
          maxLength={1200}
          placeholder="Share what stood out about the film…"
          value={reviewText}
          onChange={(event) => setReviewText(event.target.value)}
          className="w-full rounded-lg border border-[#262B36] bg-[#11141A] p-3 text-sm text-[#F3F1EC] placeholder:text-[#687182] focus:border-[#E5A93B] focus:outline-none"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <span className="text-xs text-[#9AA3B2]">
          {reviewText.length} / 1200
        </span>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Post review
        </Button>
      </div>
    </form>
  );
}
