import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';

export function ReviewForm({ onSubmit }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (comment.trim().length < 3) {
      setError('Write at least a few words before posting your review.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({ rating, comment: comment.trim() });
      setComment('');
      setRating(5);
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

      <div className="mt-4 flex items-center gap-3">
        <span className="text-sm text-[#9AA3B2]">Your rating</span>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((value) => {
            const active = value <= rating;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} out of 5 stars`}
                onClick={() => setRating(value)}
                className={`rounded p-1 transition-colors ${
                  active
                    ? 'text-[#E5A93B]'
                    : 'text-[#4B5364] hover:text-[#9AA3B2]'
                }`}
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="review-comment" className="sr-only">
          Review comment
        </label>
        <textarea
          id="review-comment"
          rows={3}
          maxLength={1200}
          placeholder="Share what stood out about the film…"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          className="w-full rounded-lg border border-[#262B36] bg-[#11141A] p-3 text-sm text-[#F3F1EC] placeholder:text-[#687182] focus:border-[#E5A93B] focus:outline-none"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <span className="text-xs text-[#9AA3B2]">
          {comment.length} / 1200
        </span>
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Post review
        </Button>
      </div>
    </form>
  );
}
