package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"movies/apperrors"
	"movies/dto"
	"movies/middlewares"

	"github.com/gin-gonic/gin"
)

type stubReviewService struct {
	ownerByReview map[int]int
}

func (s *stubReviewService) AddReview(ctx context.Context, userID int, movieID int, reviewData dto.CreateReviewRequest) error {
	return nil
}
func (s *stubReviewService) GetUserReviews(ctx context.Context, userID int) ([]dto.UserReviewResponse, error) {
	return nil, nil
}
func (s *stubReviewService) GetReviewWithId(ctx context.Context, reviewID int) (dto.DetailedReviewResponse, error) {
	return dto.DetailedReviewResponse{}, nil
}
func (s *stubReviewService) GetMovieReviews(ctx context.Context, movieID int) ([]dto.MovieReviewResponse, error) {
	return []dto.MovieReviewResponse{
		{ID: 15, UserID: 7, UserName: "John", Rating: 8.5, Review: "Great movie!"},
	}, nil
}
func (s *stubReviewService) UpdateReview(ctx context.Context, userID int, reviewID int, reviewData dto.UpdateReviewRequest) error {
	if s.ownerByReview[reviewID] != userID {
		return apperrors.ErrReviewNotFound
	}
	return nil
}
func (s *stubReviewService) DeleteReview(ctx context.Context, userID int, reviewID int) error {
	if s.ownerByReview[reviewID] != userID {
		return apperrors.ErrReviewNotFound
	}
	delete(s.ownerByReview, reviewID)
	return nil
}

func TestReviewHandlerMovieReviewsAndOwnership(t *testing.T) {
	gin.SetMode(gin.TestMode)

	svc := &stubReviewService{ownerByReview: map[int]int{15: 7}}
	handler := &ReviewHandler{RS: svc}

	t.Run("GET /movies/:id/reviews includes id and user_id without sensitive fields", func(t *testing.T) {
		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.GET("/movies/:id/reviews", handler.GetMovieReviews)

		req := httptest.NewRequest(http.MethodGet, "/movies/1/reviews", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}

		var items []map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &items); err != nil {
			t.Fatalf("invalid JSON: %v", err)
		}
		if len(items) != 1 {
			t.Fatalf("len = %d, want 1", len(items))
		}
		if items[0]["id"] != float64(15) || items[0]["user_id"] != float64(7) || items[0]["user_name"] != "John" {
			t.Fatalf("unexpected review item: %+v", items[0])
		}
		for _, forbidden := range []string{"email", "password", "hashed_password"} {
			if _, exists := items[0][forbidden]; exists {
				t.Fatalf("sensitive field %q exposed in review response", forbidden)
			}
		}
	})

	t.Run("PATCH and DELETE /reviews/:id enforce authenticated userId ownership", func(t *testing.T) {
		var authUserID int
		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.Use(func(c *gin.Context) {
			c.Set(middlewares.ContextUserIDKey, authUserID)
			c.Next()
		})
		router.PATCH("/reviews/:id", handler.UpdateReview)
		router.DELETE("/reviews/:id", handler.DeleteReview)

		// Another user (userId=99) cannot update or delete review 15 (owned by userId=7)
		authUserID = 99
		patchReq := httptest.NewRequest(http.MethodPatch, "/reviews/15", bytes.NewBufferString(`{"review":"hacked"}`))
		patchReq.Header.Set("Content-Type", "application/json")
		patchRec := httptest.NewRecorder()
		router.ServeHTTP(patchRec, patchReq)
		if patchRec.Code != http.StatusNotFound {
			t.Fatalf("other user PATCH status = %d, want 404", patchRec.Code)
		}

		delReq := httptest.NewRequest(http.MethodDelete, "/reviews/15", nil)
		delRec := httptest.NewRecorder()
		router.ServeHTTP(delRec, delReq)
		if delRec.Code != http.StatusNotFound {
			t.Fatalf("other user DELETE status = %d, want 404", delRec.Code)
		}

		// Owner (userId=7) can update and delete
		authUserID = 7
		ownerPatch := httptest.NewRequest(http.MethodPatch, "/reviews/15", bytes.NewBufferString(`{"review":"updated"}`))
		ownerPatch.Header.Set("Content-Type", "application/json")
		ownerPatchRec := httptest.NewRecorder()
		router.ServeHTTP(ownerPatchRec, ownerPatch)
		if ownerPatchRec.Code != http.StatusOK {
			t.Fatalf("owner PATCH status = %d, want 200", ownerPatchRec.Code)
		}

		ownerDel := httptest.NewRequest(http.MethodDelete, "/reviews/15", nil)
		ownerDelRec := httptest.NewRecorder()
		router.ServeHTTP(ownerDelRec, ownerDel)
		if ownerDelRec.Code != http.StatusNoContent {
			t.Fatalf("owner DELETE status = %d, want 204", ownerDelRec.Code)
		}
	})
}
