import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { getInitials } from '../../../shared/utils/formatters.js';

const RATING_OPTIONS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

export function ReviewCard({
  review,
  reviewId = null,
  isOwner = false,
  onEdit,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [rating, setRating] = useState(Number(review.rating ?? 8));
  const [reviewText, setReviewText] = useState(review.review || '');
  const [isBusy, setIsBusy] = useState(false);

  const authorName = review.user_name || 'Member';
  const canMutate = Boolean(isOwner && reviewId);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!reviewText.trim() || !onEdit || !reviewId) return;
    setIsBusy(true);
    try {
      await onEdit(reviewId, {
        rating: Number(rating),
        review: reviewText.trim(),
      });
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete || !reviewId) return;
    setIsBusy(true);
    try {
      await onDelete(reviewId);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <article className="rounded-xl border border-[#262B36] bg-[#171A21] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E222B] text-xs font-semibold text-[#E5A93B]">
            {getInitials(authorName)}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F3F1EC]">{authorName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <RatingBadge rating={review.rating} allowZero />
          {canMutate && !isEditing && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRating(Number(review.rating ?? 8));
                  setReviewText(review.review || '');
                  setIsEditing(true);
                }}
                disabled={isBusy}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                disabled={isBusy}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="mt-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-[#9AA3B2]">
              Rating
            </label>
            <select
              value={rating}
              onChange={(event) => setRating(Number(event.target.value))}
              className="rounded-md border border-[#262B36] bg-[#11141A] px-2.5 py-1 text-sm text-[#F3F1EC]"
            >
              {RATING_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value} / 10
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            value={reviewText}
            onChange={(event) => setReviewText(event.target.value)}
            className="w-full rounded-lg border border-[#262B36] bg-[#11141A] p-3 text-sm text-[#F3F1EC] focus:border-[#E5A93B] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsEditing(false)}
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
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#D4D8E0]">
          {review.review}
        </p>
      )}
    </article>
  );
}
