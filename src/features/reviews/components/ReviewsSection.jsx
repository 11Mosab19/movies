import { Link } from 'react-router-dom';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useAuth } from '../../auth/hooks/useAuth.js';
import { isReviewOwner } from '../api/reviewsApi.js';
import { useMovieReviews } from '../hooks/useMovieReviews.js';
import { ReviewCard } from './ReviewCard.jsx';
import { ReviewForm } from './ReviewForm.jsx';

export function ReviewsSection({ movieId, onReviewsMutated = null }) {
  const { user, isAuthenticated } = useAuth();
  const {
    reviews,
    isLoading,
    error,
    refetch,
    addReview,
    editReview,
    removeReview,
  } = useMovieReviews(movieId, { onMutated: onReviewsMutated });

  const hasOwnReview =
    isAuthenticated &&
    !isLoading &&
    !error &&
    reviews.some((review) => isReviewOwner(review, user));

  return (
    <section className="mt-12 border-t border-border-subtle pt-8">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold text-ink-primary">
          Reviews ({reviews.length})
        </h2>
      </div>

      {isAuthenticated ? (
        hasOwnReview ? (
          <div className="rounded-xl border border-border-subtle bg-surface p-4 text-sm text-ink-muted">
            You have already reviewed this film. Use Edit or Delete on your
            review below to make changes.
          </div>
        ) : (
          <ReviewForm onSubmit={addReview} />
        )
      ) : (
        <div className="rounded-xl border border-border-subtle bg-surface p-5 text-sm text-ink-muted">
          <Link
            to={ROUTES.LOGIN}
            className="font-medium text-ink-primary underline decoration-primary underline-offset-4 hover:text-primary"
          >
            Sign in
          </Link>{' '}
          to write a review for this film.
        </div>
      )}

      <div className="mt-6 flex flex-col gap-4">
        {isLoading ? (
          <Loader label="Loading reviews…" />
        ) : error ? (
          <ErrorMessage
            title="Could not load reviews"
            message={error}
            onRetry={refetch}
          />
        ) : reviews.length === 0 ? (
          <EmptyState
            title="No reviews yet"
            description="Be the first to leave notes on this film."
          />
        ) : (
          reviews.map((review, index) => {
            const isOwner = isAuthenticated && isReviewOwner(review, user);

            return (
              <ReviewCard
                key={review.id ?? `${review.user_id}-${index}`}
                review={review}
                reviewId={review.id ?? null}
                isOwner={isOwner}
                onEdit={editReview}
                onDelete={removeReview}
              />
            );
          })
        )}
      </div>
    </section>
  );
}
