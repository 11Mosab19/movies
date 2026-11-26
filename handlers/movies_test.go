package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"movies/dto"
	"movies/middlewares"

	"github.com/gin-gonic/gin"
)

type stubMovieService struct {
	getHomeFn func(ctx context.Context) (dto.HomeResponse, error)
}

func (s *stubMovieService) AddMovie(ctx context.Context, movieData dto.MovieReq, image io.Reader) error {
	return nil
}
func (s *stubMovieService) GetMovieById(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error) {
	return dto.MovieDetailsResponse{}, nil
}
func (s *stubMovieService) GetMovieByTitle(ctx context.Context, title string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (s *stubMovieService) GetMoviesByCategory(ctx context.Context, category string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (s *stubMovieService) GetMoviesByProducerName(ctx context.Context, producerName string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (s *stubMovieService) GetTopRatedMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (s *stubMovieService) GetUpcomingMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (s *stubMovieService) UpdateMovie(ctx context.Context, movieID int, movieUpdateData dto.UpdateMovieReq, image io.Reader) error {
	return nil
}
func (s *stubMovieService) DeleteMovie(ctx context.Context, movieID int) error {
	return nil
}
func (s *stubMovieService) GetHome(ctx context.Context) (dto.HomeResponse, error) {
	return s.getHomeFn(ctx)
}

func TestMovieHandlerGetHome(t *testing.T) {
	gin.SetMode(gin.TestMode)
	rating := 8.8

	t.Run("returns unified home payload with expected JSON keys", func(t *testing.T) {
		handler := &MovieHandler{
			MS: &stubMovieService{
				getHomeFn: func(ctx context.Context) (dto.HomeResponse, error) {
					return dto.HomeResponse{
						PopularMovies: []dto.PopularMovieResponse{
							{
								MovieSummaryResponse: dto.MovieSummaryResponse{
									Id:             1,
									Title:          "Inception",
									PosterUrl:      "https://img/inception.jpg",
									Category:       "Sci-Fi",
									ImdbRating:     &rating,
									InternalRating: 9.2,
								},
								ReviewsCount: 12,
							},
						},
						TopRatedMovies: []dto.MovieSummaryResponse{
							{
								Id:             2,
								Title:          "The Godfather",
								PosterUrl:      "https://img/godfather.jpg",
								Category:       "Crime",
								ImdbRating:     &rating,
								InternalRating: 9.5,
							},
						},
						UpcomingMovies: []dto.MovieSummaryResponse{},
						Categories:     []string{"Action", "Drama"},
					}, nil
				},
			},
		}

		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.GET("/home", handler.GetHome)

		req := httptest.NewRequest(http.MethodGet, "/home", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (%s)", rec.Code, rec.Body.String())
		}

		var body map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
			t.Fatalf("invalid JSON response: %v", err)
		}

		for _, key := range []string{"popular_movies", "top_rated_movies", "upcoming_movies", "categories"} {
			if _, ok := body[key]; !ok {
				t.Fatalf("missing key %q in response: %s", key, rec.Body.String())
			}
		}

		popularList := body["popular_movies"].([]any)
		firstPopular := popularList[0].(map[string]any)
		if firstPopular["reviews_count"] != float64(12) || firstPopular["title"] != "Inception" {
			t.Fatalf("unexpected popular movie item: %+v", firstPopular)
		}

		topRatedList := body["top_rated_movies"].([]any)
		firstTopRated := topRatedList[0].(map[string]any)
		if _, hasReviewsCount := firstTopRated["reviews_count"]; hasReviewsCount {
			t.Fatalf("top_rated_movies should preserve MovieSummaryResponse without reviews_count: %+v", firstTopRated)
		}

		upcomingList := body["upcoming_movies"].([]any)
		if len(upcomingList) != 0 {
			t.Fatalf("expected empty array for upcoming_movies, got %v", upcomingList)
		}
	})

	t.Run("handles service errors through ErrorMiddleWare", func(t *testing.T) {
		handler := &MovieHandler{
			MS: &stubMovieService{
				getHomeFn: func(ctx context.Context) (dto.HomeResponse, error) {
					return dto.HomeResponse{}, errors.New("database error")
				},
			},
		}

		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.GET("/home", handler.GetHome)

		req := httptest.NewRequest(http.MethodGet, "/home", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusInternalServerError {
			t.Fatalf("status = %d, want 500", rec.Code)
		}
	})
}
