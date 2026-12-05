export const REVIEW_RATING_MIN = 0;
export const REVIEW_RATING_MAX = 10;
export const REVIEW_TEXT_MAX_LENGTH = 1200;

export function validateReviewRating(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return 'Rating is required.';
  }
  const numeric = Number(value);
  if (
    !Number.isFinite(numeric) ||
    numeric < REVIEW_RATING_MIN ||
    numeric > REVIEW_RATING_MAX
  ) {
    return 'Rating must be between 0 and 10.';
  }
  return '';
}

export function validateReviewText(
  value,
  emptyMessage = 'Write a review before posting.'
) {
  if (typeof value !== 'string' || !value.trim()) {
    return emptyMessage;
  }
  return '';
}

export function validateReviewInput(
  { rating, review },
  { emptyReviewMessage = 'Write a review before posting.' } = {}
) {
  const ratingError = validateReviewRating(rating);
  if (ratingError) {
    return ratingError;
  }
  return validateReviewText(review, emptyReviewMessage);
}
