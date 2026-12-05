package services

import (
	"context"
	"errors"
	"movies/apperrors"
	"movies/dto"
	"movies/models"
	"testing"
)

type fakeReviewRepo struct {
	reviews      map[int]models.Review
	movieReviews []models.ReviewForMovie
	getMovieErr  error
}

func newFakeReviewRepo() *fakeReviewRepo {
	return &fakeReviewRepo{
		reviews: map[int]models.Review{
			15: {Id: 15, UserID: 7, MovieId: 1, Review: "Great movie!", Rating: 8.5},
		},
		movieReviews: []models.ReviewForMovie{
			{ID: 15, UserID: 7, UserName: "John", Rating: 8.5, Review: "Great movie!"},
		},
	}
}

func (f *fakeReviewRepo) AddReview(ctx context.Context, review models.Review) error { return nil }
func (f *fakeReviewRepo) GetUserReviews(ctx context.Context, userID int) ([]models.ReviewsForUserWithMovie, error) {
	return nil, nil
}
func (f *fakeReviewRepo) GetReviewWithId(ctx context.Context, reviewID int) (models.DetailedReview, error) {
	return models.DetailedReview{}, nil
}
func (f *fakeReviewRepo) GetMovieReviews(ctx context.Context, movieID int) ([]models.ReviewForMovie, error) {
	if f.getMovieErr != nil {
		return nil, f.getMovieErr
	}
	return f.movieReviews, nil
}
func (f *fakeReviewRepo) UpdateReview(ctx context.Context, userID int, reviewID int, data models.UpdateReviewData) error {
	rev, ok := f.reviews[reviewID]
	if !ok || rev.UserID != userID {
		return apperrors.ErrReviewNotFound
	}
	if data.Review != nil {
		rev.Review = *data.Review
	}
	if data.Rating != nil {
		rev.Rating = *data.Rating
	}
	f.reviews[reviewID] = rev
	return nil
}
func (f *fakeReviewRepo) DeleteReview(ctx context.Context, userID int, reviewID int) error {
	rev, ok := f.reviews[reviewID]
	if !ok || rev.UserID != userID {
		return apperrors.ErrReviewNotFound
	}
	delete(f.reviews, reviewID)
	return nil
}

func TestReviewServiceIDsAndOwnership(t *testing.T) {
	t.Run("GetMovieReviews maps id and user_id", func(t *testing.T) {
		repo := newFakeReviewRepo()
		svc := &ReviewService{RR: repo}

		res, err := svc.GetMovieReviews(context.Background(), 1)
		if err != nil {
			t.Fatalf("GetMovieReviews failed: %v", err)
		}
		if len(res) != 1 || res[0].ID != 15 || res[0].UserID != 7 || res[0].UserName != "John" || res[0].Rating != 8.5 || res[0].Review != "Great movie!" {
			t.Fatalf("unexpected review response: %+v", res)
		}
	})

	t.Run("user cannot update or delete another user's review", func(t *testing.T) {
		repo := newFakeReviewRepo()
		svc := &ReviewService{RR: repo}
		newText := "Hijacked"

		if err := svc.UpdateReview(context.Background(), 99, 15, dto.UpdateReviewRequest{Review: &newText}); !errors.Is(err, apperrors.ErrReviewNotFound) {
			t.Fatalf("other user UpdateReview err = %v, want %v", err, apperrors.ErrReviewNotFound)
		}
		if err := svc.DeleteReview(context.Background(), 99, 15); !errors.Is(err, apperrors.ErrReviewNotFound) {
			t.Fatalf("other user DeleteReview err = %v, want %v", err, apperrors.ErrReviewNotFound)
		}

		// Owner succeeds
		if err := svc.UpdateReview(context.Background(), 7, 15, dto.UpdateReviewRequest{Review: &newText}); err != nil {
			t.Fatalf("owner UpdateReview failed: %v", err)
		}
		if err := svc.DeleteReview(context.Background(), 7, 15); err != nil {
			t.Fatalf("owner DeleteReview failed: %v", err)
		}
	})
}
