import { useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { RatingBadge } from '../../../shared/components/RatingBadge.jsx';
import { formatDate, getInitials } from '../../../shared/utils/formatters.js';

export function ReviewCard({
  review,
  isOwner = false,
  onEdit,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [rating, setRating] = useState(Number(review.rating) || 5);
  const [comment, setComment] = useState(review.comment || review.content || '');
  const [isBusy, setIsBusy] = useState(false);

  const reviewId = review.id ?? review._id;
  const authorName =
    review.user?.name || review.author?.name || review.userName || 'Member';
  const createdAt = formatDate(review.createdAt || review.updatedAt);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!comment.trim() || !onEdit) return;
    setIsBusy(true);
    try {
      await onEdit(reviewId, { rating, comment: comment.trim() });
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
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
            {createdAt && (
              <p className="text-xs text-[#9AA3B2]">{createdAt}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <RatingBadge rating={review.rating} />
          {isOwner && !isEditing && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(true)}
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
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} / 5
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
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
          {review.comment || review.content}
        </p>
      )}
    </article>
  );
}
