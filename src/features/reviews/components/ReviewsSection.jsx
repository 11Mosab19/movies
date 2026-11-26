import { Link } from 'react-router-dom';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useAuth } from '../../auth/hooks/useAuth.js';
import { useMovieReviews } from '../hooks/useMovieReviews.js';
import { ReviewCard } from './ReviewCard.jsx';
import { ReviewForm } from './ReviewForm.jsx';

export function ReviewsSection({ movieId }) {
  const { user, isAuthenticated } = useAuth();
  const {
    reviews,
    isLoading,
    error,
    refetch,
    addReview,
    editReview,
    removeReview,
  } = useMovieReviews(movieId);

  const currentUserId = user?.id ?? user?._id;

  return (
    <section className="mt-12 border-t border-[#262B36] pt-8">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-bold text-[#F3F1EC]">
          Reviews ({reviews.length})
        </h2>
      </div>

      {isAuthenticated ? (
        <ReviewForm onSubmit={addReview} />
      ) : (
        <div className="rounded-xl border border-[#262B36] bg-[#171A21] p-5 text-sm text-[#9AA3B2]">
          <Link
            to={ROUTES.LOGIN}
            className="font-medium text-[#E5A93B] hover:text-[#EFB84F]"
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
          reviews.map((review) => {
            const reviewAuthorId =
              review.user?.id ?? review.user?._id ?? review.userId;
            const isOwner =
              Boolean(currentUserId) &&
              Boolean(reviewAuthorId) &&
              String(currentUserId) === String(reviewAuthorId);

            return (
              <ReviewCard
                key={review.id ?? review._id}
                review={review}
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
