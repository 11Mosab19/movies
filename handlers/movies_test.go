package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"movies/apperrors"
	"movies/dto"
	"movies/middlewares"
	"movies/services"

	"github.com/gin-gonic/gin"
)

type stubMovieService struct {
	getHomeFn      func(ctx context.Context) (dto.HomeResponse, error)
	getMovieByIDFn func(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error)
	listMoviesFn   func(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error)
}

func (s *stubMovieService) AddMovie(ctx context.Context, movieData dto.MovieReq, image io.Reader) error {
	return nil
}
func (s *stubMovieService) GetMovieById(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error) {
	if s.getMovieByIDFn != nil {
		return s.getMovieByIDFn(ctx, movieID)
	}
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
func (s *stubMovieService) ListMovies(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error) {
	if s.listMoviesFn != nil {
		return s.listMoviesFn(ctx, query)
	}
	return dto.PaginatedMoviesResponse{}, nil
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

func TestMovieHandlerGetMovieByIdActorImages(t *testing.T) {
	gin.SetMode(gin.TestMode)

	handler := &MovieHandler{
		MS: &stubMovieService{
			getMovieByIDFn: func(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error) {
				return dto.MovieDetailsResponse{
					Id:    movieID,
					Title: "Inception",
					Actors: []dto.ActorInMovieRes{
						{ActorId: 1, Name: "Actor A", ImageURL: "https://cdn/a.jpg", Role: "star", CharacterName: "Cobb"},
						{ActorId: 2, Name: "Actor B", ImageURL: "", Role: "guest", CharacterName: "Extra"},
					},
				}, nil
			},
		},
	}

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())
	router.GET("/movies/:id", handler.GetMovieById)

	req := httptest.NewRequest(http.MethodGet, "/movies/1", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}

	var body struct {
		Actors []dto.ActorInMovieRes `json:"actors"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid JSON: %v", err)
	}
	if len(body.Actors) != 2 || body.Actors[0].ImageURL != "https://cdn/a.jpg" || body.Actors[1].ImageURL != "" {
		t.Fatalf("unexpected actors payload: %+v", body.Actors)
	}
}

func TestMovieHandlerGetMoviesSearchAndPagination(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var capturedQuery dto.MovieListQuery
	handler := &MovieHandler{
		MS: &stubMovieService{
			listMoviesFn: func(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error) {
				capturedQuery = query
				if query.Category == "BadCat" {
					return dto.PaginatedMoviesResponse{}, apperrors.ErrInvalidCategoryInput
				}
				limit := query.Limit
				if limit > services.MaxMoviesPageLimit {
					limit = services.MaxMoviesPageLimit
				}
				return dto.PaginatedMoviesResponse{
					Movies: []dto.MovieSummaryResponse{
						{Id: 1, Title: "Batman Begins", Category: "Action"},
					},
					Pagination: dto.PaginationMeta{
						Page:       query.Page,
						Limit:      limit,
						Total:      1,
						TotalPages: 1,
					},
				}, nil
			},
		},
	}

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())
	router.GET("/movies", handler.GetMovies)

	t.Run("defaults page=1 and limit=10", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/movies", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (%s)", rec.Code, rec.Body.String())
		}
		if capturedQuery.Page != 1 || capturedQuery.Limit != services.DefaultMoviesPageLimit {
			t.Fatalf("unexpected default query: %+v", capturedQuery)
		}
	})

	t.Run("forwards search, category, page, limit and returns pagination meta", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/movies?search=batman&category=Action&page=2&limit=5", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (%s)", rec.Code, rec.Body.String())
		}
		if capturedQuery.Search != "batman" || capturedQuery.Category != "Action" || capturedQuery.Page != 2 || capturedQuery.Limit != 5 {
			t.Fatalf("unexpected parsed query: %+v", capturedQuery)
		}

		var body map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
			t.Fatalf("invalid JSON: %v", err)
		}
		if _, ok := body["movies"]; !ok {
			t.Fatalf("missing movies field: %s", rec.Body.String())
		}
		pagination := body["pagination"].(map[string]any)
		if pagination["page"] != float64(2) || pagination["limit"] != float64(5) || pagination["total"] != float64(1) || pagination["total_pages"] != float64(1) {
			t.Fatalf("unexpected pagination meta: %+v", pagination)
		}
	})

	t.Run("rejects invalid page and limit with 400", func(t *testing.T) {
		for _, url := range []string{"/movies?page=0", "/movies?page=-2", "/movies?page=abc", "/movies?limit=0", "/movies?limit=-5", "/movies?limit=xyz", "/movies?category=BadCat"} {
			req := httptest.NewRequest(http.MethodGet, url, nil)
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("GET %s status = %d, want 400", url, rec.Code)
			}
		}
	})
}
