package handlers

import (
	"bytes"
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
	getHomeFn              func(ctx context.Context) (dto.HomeResponse, error)
	getMovieByIDFn         func(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error)
	listMoviesFn           func(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error)
	addActorToMovieFn      func(ctx context.Context, movieID int, req dto.AddMovieActorReq) error
	updateMovieActorFn     func(ctx context.Context, movieID int, actorID int, req dto.UpdateMovieActorReq) error
	removeActorFromMovieFn func(ctx context.Context, movieID int, actorID int) error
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
func (s *stubMovieService) AddActorToMovie(ctx context.Context, movieID int, req dto.AddMovieActorReq) error {
	if s.addActorToMovieFn != nil {
		return s.addActorToMovieFn(ctx, movieID, req)
	}
	return nil
}
func (s *stubMovieService) UpdateMovieActor(ctx context.Context, movieID int, actorID int, req dto.UpdateMovieActorReq) error {
	if s.updateMovieActorFn != nil {
		return s.updateMovieActorFn(ctx, movieID, actorID, req)
	}
	return nil
}
func (s *stubMovieService) RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error {
	if s.removeActorFromMovieFn != nil {
		return s.removeActorFromMovieFn(ctx, movieID, actorID)
	}
	return nil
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

func TestMovieHandlerMovieActors(t *testing.T) {
	gin.SetMode(gin.TestMode)

	t.Run("POST /movies/:id/actors handles success, 404, 409, and 400", func(t *testing.T) {
		relations := map[string]bool{}
		existingMovies := map[int]bool{5: true}
		existingActors := map[int]bool{7: true}

		handler := &MovieHandler{
			MS: &stubMovieService{
				addActorToMovieFn: func(ctx context.Context, movieID int, req dto.AddMovieActorReq) error {
					if !existingMovies[movieID] {
						return apperrors.ErrMovieNotFound
					}
					if !existingActors[req.ActorID] {
						return apperrors.ErrActorNotFound
					}
					if req.Role != "star" && req.Role != "guest" {
						return apperrors.ErrInvalidActorRole
					}
					key := "5:7"
					if relations[key] {
						return apperrors.ErrActorAlreadyInMovie
					}
					relations[key] = true
					return nil
				},
			},
		}

		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.POST("/movies/:id/actors", handler.AddActorToMovie)

		// Success -> 201
		req := httptest.NewRequest(http.MethodPost, "/movies/5/actors", bytes.NewBufferString(`{"actor_id":7,"role":"star","character_name":"Dom Cobb"}`))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want 201 (%s)", rec.Code, rec.Body.String())
		}

		// Duplicate -> 409
		dupReq := httptest.NewRequest(http.MethodPost, "/movies/5/actors", bytes.NewBufferString(`{"actor_id":7,"role":"star"}`))
		dupReq.Header.Set("Content-Type", "application/json")
		dupRec := httptest.NewRecorder()
		router.ServeHTTP(dupRec, dupReq)
		if dupRec.Code != http.StatusConflict {
			t.Fatalf("duplicate status = %d, want 409 (%s)", dupRec.Code, dupRec.Body.String())
		}

		// Missing movie -> 404
		missingMovieReq := httptest.NewRequest(http.MethodPost, "/movies/999/actors", bytes.NewBufferString(`{"actor_id":7,"role":"star"}`))
		missingMovieReq.Header.Set("Content-Type", "application/json")
		missingMovieRec := httptest.NewRecorder()
		router.ServeHTTP(missingMovieRec, missingMovieReq)
		if missingMovieRec.Code != http.StatusNotFound {
			t.Fatalf("missing movie status = %d, want 404", missingMovieRec.Code)
		}

		// Missing actor -> 404
		missingActorReq := httptest.NewRequest(http.MethodPost, "/movies/5/actors", bytes.NewBufferString(`{"actor_id":999,"role":"star"}`))
		missingActorReq.Header.Set("Content-Type", "application/json")
		missingActorRec := httptest.NewRecorder()
		router.ServeHTTP(missingActorRec, missingActorReq)
		if missingActorRec.Code != http.StatusNotFound {
			t.Fatalf("missing actor status = %d, want 404", missingActorRec.Code)
		}

		// Invalid movie ID / JSON -> 400
		badReq := httptest.NewRequest(http.MethodPost, "/movies/abc/actors", bytes.NewBufferString(`{"actor_id":7,"role":"star"}`))
		badReq.Header.Set("Content-Type", "application/json")
		badRec := httptest.NewRecorder()
		router.ServeHTTP(badRec, badReq)
		if badRec.Code != http.StatusBadRequest {
			t.Fatalf("invalid movie id status = %d, want 400", badRec.Code)
		}
	})

	t.Run("PATCH /movies/:id/actors/:actor_id updates relation and rejects missing/empty/invalid", func(t *testing.T) {
		handler := &MovieHandler{
			MS: &stubMovieService{
				updateMovieActorFn: func(ctx context.Context, movieID int, actorID int, req dto.UpdateMovieActorReq) error {
					if req.Role == nil && req.CharacterName == nil {
						return apperrors.ErrEmptyUpdate
					}
					if movieID != 5 || actorID != 7 {
						return apperrors.ErrMovieActorNotFound
					}
					return nil
				},
			},
		}

		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.PATCH("/movies/:id/actors/:actor_id", handler.UpdateMovieActor)

		// Success -> 204
		req := httptest.NewRequest(http.MethodPatch, "/movies/5/actors/7", bytes.NewBufferString(`{"role":"guest","character_name":"Mal"}`))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204 (%s)", rec.Code, rec.Body.String())
		}

		// Missing relation -> 404
		missingReq := httptest.NewRequest(http.MethodPatch, "/movies/5/actors/99", bytes.NewBufferString(`{"role":"guest"}`))
		missingReq.Header.Set("Content-Type", "application/json")
		missingRec := httptest.NewRecorder()
		router.ServeHTTP(missingRec, missingReq)
		if missingRec.Code != http.StatusNotFound {
			t.Fatalf("missing relation status = %d, want 404", missingRec.Code)
		}

		// Empty update -> 400
		emptyReq := httptest.NewRequest(http.MethodPatch, "/movies/5/actors/7", bytes.NewBufferString(`{}`))
		emptyReq.Header.Set("Content-Type", "application/json")
		emptyRec := httptest.NewRecorder()
		router.ServeHTTP(emptyRec, emptyReq)
		if emptyRec.Code != http.StatusBadRequest {
			t.Fatalf("empty update status = %d, want 400", emptyRec.Code)
		}
	})

	t.Run("DELETE /movies/:id/actors/:actor_id deletes relation and returns 404 when missing", func(t *testing.T) {
		handler := &MovieHandler{
			MS: &stubMovieService{
				removeActorFromMovieFn: func(ctx context.Context, movieID int, actorID int) error {
					if movieID != 5 || actorID != 7 {
						return apperrors.ErrMovieActorNotFound
					}
					return nil
				},
			},
		}

		router := gin.New()
		router.Use(middlewares.ErrorMiddleWare())
		router.DELETE("/movies/:id/actors/:actor_id", handler.RemoveActorFromMovie)

		delReq := httptest.NewRequest(http.MethodDelete, "/movies/5/actors/7", nil)
		delRec := httptest.NewRecorder()
		router.ServeHTTP(delRec, delReq)
		if delRec.Code != http.StatusNoContent {
			t.Fatalf("delete status = %d, want 204", delRec.Code)
		}

		missingReq := httptest.NewRequest(http.MethodDelete, "/movies/5/actors/99", nil)
		missingRec := httptest.NewRecorder()
		router.ServeHTTP(missingRec, missingReq)
		if missingRec.Code != http.StatusNotFound {
			t.Fatalf("missing delete status = %d, want 404", missingRec.Code)
		}
	})
}
