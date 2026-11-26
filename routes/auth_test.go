package routes

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"movies/dto"
	"movies/handlers"
	"movies/middlewares"
	"movies/models"

	"github.com/gin-gonic/gin"
)

func TestAuthRateLimitsWiredOnEndpoints(t *testing.T) {
	gin.SetMode(gin.TestMode)

	limiters := middlewares.NewAuthRateLimiters(middlewares.RateLimitConfig{
		Enabled:     true,
		Window:      time.Minute,
		LoginMax:    1,
		RegisterMax: 1,
		RefreshMax:  1,
		PasswordMax: 1,
	})

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())
	RegisterAuthRoutes(router, &handlers.AuthHandler{}, limiters)

	for _, path := range []string{"/auth/login", "/auth/register", "/auth/refresh"} {
		// First call passes rate limit (fails downstream validation/cookie with 400 or 401, not 429)
		req1 := httptest.NewRequest(http.MethodPost, path, nil)
		req1.RemoteAddr = "203.0.113.50:1111"
		rec1 := httptest.NewRecorder()
		router.ServeHTTP(rec1, req1)
		if rec1.Code == http.StatusTooManyRequests {
			t.Fatalf("%s first request unexpectedly rate-limited", path)
		}

		// Second call exceeds limit -> 429
		req2 := httptest.NewRequest(http.MethodPost, path, nil)
		req2.RemoteAddr = "203.0.113.50:1111"
		rec2 := httptest.NewRecorder()
		router.ServeHTTP(rec2, req2)
		if rec2.Code != http.StatusTooManyRequests {
			t.Fatalf("%s second request status = %d, want 429", path, rec2.Code)
		}
	}
}

type routeStubTokenVerifier struct{}

func (routeStubTokenVerifier) VerifyToken(tokenString string) (*models.Claims, error) {
	return nil, nil
}

type routeStubMovieService struct{}

func (routeStubMovieService) AddMovie(ctx context.Context, movieData dto.MovieReq, image io.Reader) error {
	return nil
}
func (routeStubMovieService) GetMovieById(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error) {
	return dto.MovieDetailsResponse{}, nil
}
func (routeStubMovieService) GetMovieByTitle(ctx context.Context, title string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (routeStubMovieService) GetMoviesByCategory(ctx context.Context, category string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (routeStubMovieService) GetMoviesByProducerName(ctx context.Context, producerName string) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (routeStubMovieService) GetTopRatedMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (routeStubMovieService) GetUpcomingMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	return nil, nil
}
func (routeStubMovieService) UpdateMovie(ctx context.Context, movieID int, movieUpdateData dto.UpdateMovieReq, image io.Reader) error {
	return nil
}
func (routeStubMovieService) DeleteMovie(ctx context.Context, movieID int) error {
	return nil
}
func (routeStubMovieService) GetHome(ctx context.Context) (dto.HomeResponse, error) {
	return dto.HomeResponse{
		PopularMovies:  []dto.PopularMovieResponse{},
		TopRatedMovies: []dto.MovieSummaryResponse{},
		UpcomingMovies: []dto.MovieSummaryResponse{},
		Categories:     []string{"Action"},
	}, nil
}
func (routeStubMovieService) ListMovies(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error) {
	return dto.PaginatedMoviesResponse{
		Movies: []dto.MovieSummaryResponse{},
		Pagination: dto.PaginationMeta{
			Page:       query.Page,
			Limit:      query.Limit,
			Total:      0,
			TotalPages: 0,
		},
	}, nil
}

func TestHomeRouteIsPublic(t *testing.T) {
	gin.SetMode(gin.TestMode)

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())

	RegisterRoutes(
		router,
		&middlewares.AuthMiddleware{AS: routeStubTokenVerifier{}},
		&handlers.AuthHandler{},
		&handlers.UserHandler{},
		&handlers.MovieHandler{MS: routeStubMovieService{}},
		&handlers.ActorHandler{},
		&handlers.ReviewHandler{},
		&handlers.WatchListHandler{},
		middlewares.AuthRateLimiters{},
	)

	req := httptest.NewRequest(http.MethodGet, "/home", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("GET /home without auth status = %d, want 200 (%s)", rec.Code, rec.Body.String())
	}

	moviesReq := httptest.NewRequest(http.MethodGet, "/movies?search=bat&category=Action&page=1&limit=10", nil)
	moviesRec := httptest.NewRecorder()
	router.ServeHTTP(moviesRec, moviesReq)

	if moviesRec.Code != http.StatusOK {
		t.Fatalf("GET /movies without auth status = %d, want 200 (%s)", moviesRec.Code, moviesRec.Body.String())
	}
}
