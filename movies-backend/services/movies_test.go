package services

import (
	"context"
	"errors"
	"movies/apperrors"
	"movies/dto"
	"movies/models"
	"testing"
)

type fakeMovieRepo struct {
	popularMovies  []models.PopularMovie
	topRatedMovies []models.Movie
	upcomingMovies []models.Movie
	movieDetails   models.MovieWithActors
	searchMovies   []models.Movie
	searchTotal    int
	popularErr     error
	topRatedErr    error
	upcomingErr    error
	searchErr      error
	popularLimit   int
	topRatedCalled bool
	upcomingCalled bool
	lastSearch     string
	lastCategory   string
	lastLimit      int
	lastOffset     int
	addActorErr    error
	updateActorErr error
	removeActorErr error
	lastAddedActor models.MovieActor
	lastUpdateData models.UpdateMovieActorData
	lastMovieID    int
	lastActorID    int
}

func (f *fakeMovieRepo) AddMovie(ctx context.Context, movie models.Movie) error { return nil }
func (f *fakeMovieRepo) DeleteMovie(ctx context.Context, movieID int) error     { return nil }
func (f *fakeMovieRepo) GetMovieByTitle(ctx context.Context, title string) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) GetAllMoviesByRating(ctx context.Context) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) GetMovieById(ctx context.Context, movieID int) (models.MovieWithActors, error) {
	return f.movieDetails, nil
}
func (f *fakeMovieRepo) GetMoviesByProducerName(ctx context.Context, producerName string) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) GetMoviesByCategory(ctx context.Context, category string) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) GetAllUpcomingMovies(ctx context.Context) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) GetMoviesByIds(ctx context.Context, ids []int) ([]models.Movie, error) {
	return nil, nil
}
func (f *fakeMovieRepo) UpdateMovie(ctx context.Context, id int, fields map[string]interface{}) error {
	return nil
}
func (f *fakeMovieRepo) AddActorToMovie(ctx context.Context, movieActor models.MovieActor) error {
	f.lastAddedActor = movieActor
	return f.addActorErr
}
func (f *fakeMovieRepo) UpdateMovieActor(ctx context.Context, movieID int, actorID int, data models.UpdateMovieActorData) error {
	f.lastMovieID = movieID
	f.lastActorID = actorID
	f.lastUpdateData = data
	return f.updateActorErr
}
func (f *fakeMovieRepo) RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error {
	f.lastMovieID = movieID
	f.lastActorID = actorID
	return f.removeActorErr
}

func (f *fakeMovieRepo) GetPopularMovies(ctx context.Context, limit int) ([]models.PopularMovie, error) {
	f.popularLimit = limit
	if f.popularErr != nil {
		return nil, f.popularErr
	}
	return f.popularMovies, nil
}

func (f *fakeMovieRepo) GetTopRatedMovies(ctx context.Context) ([]models.Movie, error) {
	f.topRatedCalled = true
	if f.topRatedErr != nil {
		return nil, f.topRatedErr
	}
	return f.topRatedMovies, nil
}

func (f *fakeMovieRepo) GetUpcomingMoviesLimited(ctx context.Context) ([]models.Movie, error) {
	f.upcomingCalled = true
	if f.upcomingErr != nil {
		return nil, f.upcomingErr
	}
	return f.upcomingMovies, nil
}

func (f *fakeMovieRepo) SearchMovies(ctx context.Context, search string, category string, limit int, offset int) ([]models.Movie, int, error) {
	f.lastSearch = search
	f.lastCategory = category
	f.lastLimit = limit
	f.lastOffset = offset
	if f.searchErr != nil {
		return nil, 0, f.searchErr
	}
	return f.searchMovies, f.searchTotal, nil
}

func TestMovieServiceGetHome(t *testing.T) {
	rating := 8.7

	t.Run("aggregates popular, top_rated, upcoming, and categories", func(t *testing.T) {
		repo := &fakeMovieRepo{
			popularMovies: []models.PopularMovie{
				{
					Movie: models.Movie{
						Id:             1,
						Title:          "Popular Movie",
						PosterUrl:      "https://example.com/p1.jpg",
						Category:       "Action",
						ImdbRating:     &rating,
						InternalRating: 9.1,
					},
					ReviewsCount: 25,
				},
			},
			topRatedMovies: []models.Movie{
				{
					Id:             2,
					Title:          "Top Rated Movie",
					PosterUrl:      "https://example.com/p2.jpg",
					Category:       "Drama",
					ImdbRating:     &rating,
					InternalRating: 8.9,
				},
			},
			upcomingMovies: []models.Movie{
				{
					Id:         3,
					Title:      "Upcoming Movie",
					PosterUrl:  "https://example.com/p3.jpg",
					Category:   "Sci-Fi",
					ImdbRating: nil,
				},
			},
		}

		svc := &MovieService{MR: repo}
		home, err := svc.GetHome(context.Background())
		if err != nil {
			t.Fatalf("GetHome failed: %v", err)
		}
		if repo.popularLimit != HomeSectionLimit {
			t.Fatalf("popularLimit = %d, want %d", repo.popularLimit, HomeSectionLimit)
		}
		if !repo.topRatedCalled || !repo.upcomingCalled {
			t.Fatalf("expected existing limited repo methods to be reused (topRated=%v, upcoming=%v)", repo.topRatedCalled, repo.upcomingCalled)
		}
		if len(home.PopularMovies) != 1 || home.PopularMovies[0].ReviewsCount != 25 || home.PopularMovies[0].Id != 1 {
			t.Fatalf("unexpected popular movies: %+v", home.PopularMovies)
		}
		if len(home.TopRatedMovies) != 1 || home.TopRatedMovies[0].Id != 2 {
			t.Fatalf("unexpected top rated movies: %+v", home.TopRatedMovies)
		}
		if len(home.UpcomingMovies) != 1 || home.UpcomingMovies[0].Id != 3 {
			t.Fatalf("unexpected upcoming movies: %+v", home.UpcomingMovies)
		}
		if len(home.Categories) != len(MovieCategories) {
			t.Fatalf("len(categories) = %d, want %d", len(home.Categories), len(MovieCategories))
		}
		home.Categories[0] = "Mutated"
		if MovieCategories[0] == "Mutated" {
			t.Fatalf("MovieCategories slice was mutated")
		}
	})

	t.Run("empty slices are non-nil", func(t *testing.T) {
		svc := &MovieService{MR: &fakeMovieRepo{}}
		home, err := svc.GetHome(context.Background())
		if err != nil {
			t.Fatalf("GetHome failed: %v", err)
		}
		if home.PopularMovies == nil || home.TopRatedMovies == nil || home.UpcomingMovies == nil || home.Categories == nil {
			t.Fatalf("expected non-nil slices in HomeResponse: %+v", home)
		}
	})

	t.Run("fails cleanly without partial data when any repository fails", func(t *testing.T) {
		dbErr := errors.New("db failure")
		for name, repo := range map[string]*fakeMovieRepo{
			"popular fails":   {popularErr: dbErr},
			"top rated fails": {topRatedErr: dbErr},
			"upcoming fails":  {upcomingErr: dbErr},
		} {
			t.Run(name, func(t *testing.T) {
				svc := &MovieService{MR: repo}
				if _, err := svc.GetHome(context.Background()); !errors.Is(err, dbErr) {
					t.Fatalf("err = %v, want %v", err, dbErr)
				}
			})
		}
	})
}

func TestMovieServiceGetMovieByIdActorImages(t *testing.T) {
	repo := &fakeMovieRepo{
		movieDetails: models.MovieWithActors{
			Movie: models.Movie{Id: 10, Title: "Test Movie"},
			Actors: []models.ActorInMovie{
				{ActorId: 1, Name: "With Image", ImageURL: "https://cdn/actor.jpg", Role: "star", CharacterName: "Hero"},
				{ActorId: 2, Name: "No Image", ImageURL: "", Role: "guest", CharacterName: "Extra"},
			},
		},
	}

	svc := &MovieService{MR: repo}
	details, err := svc.GetMovieById(context.Background(), 10)
	if err != nil {
		t.Fatalf("GetMovieById failed: %v", err)
	}
	if len(details.Actors) != 2 {
		t.Fatalf("len(Actors) = %d, want 2", len(details.Actors))
	}
	if details.Actors[0].ImageURL != "https://cdn/actor.jpg" {
		t.Fatalf("actor 0 ImageURL = %q", details.Actors[0].ImageURL)
	}
	if details.Actors[1].ImageURL != "" {
		t.Fatalf("actor 1 without image should have empty ImageURL, got %q", details.Actors[1].ImageURL)
	}
}

func TestMovieServiceListMovies(t *testing.T) {
	rating := 8.5

	t.Run("no filters and pagination math", func(t *testing.T) {
		repo := &fakeMovieRepo{
			searchTotal: 45,
			searchMovies: []models.Movie{
				{Id: 1, Title: "M1", Category: "Action", ImdbRating: &rating, InternalRating: 8.9},
			},
		}
		svc := &MovieService{MR: repo}

		res, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Page: 2, Limit: 10})
		if err != nil {
			t.Fatalf("ListMovies failed: %v", err)
		}
		if repo.lastOffset != 10 || repo.lastLimit != 10 || repo.lastSearch != "" || repo.lastCategory != "" {
			t.Fatalf("unexpected repo args: search=%q cat=%q limit=%d offset=%d", repo.lastSearch, repo.lastCategory, repo.lastLimit, repo.lastOffset)
		}
		if res.Pagination.Page != 2 || res.Pagination.Limit != 10 || res.Pagination.Total != 45 || res.Pagination.TotalPages != 5 {
			t.Fatalf("unexpected pagination meta: %+v", res.Pagination)
		}
	})

	t.Run("combines search and case-insensitive canonical category", func(t *testing.T) {
		repo := &fakeMovieRepo{searchTotal: 10}
		svc := &MovieService{MR: repo}

		res, err := svc.ListMovies(context.Background(), dto.MovieListQuery{
			Search:   "  batman  ",
			Category: "action",
			Page:     1,
			Limit:    10,
		})
		if err != nil {
			t.Fatalf("ListMovies failed: %v", err)
		}
		if repo.lastSearch != "batman" || repo.lastCategory != "Action" {
			t.Fatalf("expected trimmed search & canonical category, got search=%q cat=%q", repo.lastSearch, repo.lastCategory)
		}
		if res.Pagination.TotalPages != 1 {
			t.Fatalf("TotalPages = %d, want 1", res.Pagination.TotalPages)
		}
	})

	t.Run("empty results yield 0 total_pages and empty slice", func(t *testing.T) {
		repo := &fakeMovieRepo{searchTotal: 0}
		svc := &MovieService{MR: repo}

		res, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Search: "nope", Page: 1, Limit: 10})
		if err != nil {
			t.Fatalf("ListMovies failed: %v", err)
		}
		if res.Movies == nil || len(res.Movies) != 0 || res.Pagination.Total != 0 || res.Pagination.TotalPages != 0 {
			t.Fatalf("unexpected empty result: %+v", res)
		}
	})

	t.Run("enforces maximum limit and rejects invalid page/limit/category", func(t *testing.T) {
		repo := &fakeMovieRepo{searchTotal: 100}
		svc := &MovieService{MR: repo}

		res, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Page: 2, Limit: 500})
		if err != nil {
			t.Fatalf("ListMovies failed: %v", err)
		}
		if res.Pagination.Limit != MaxMoviesPageLimit || repo.lastLimit != MaxMoviesPageLimit || repo.lastOffset != MaxMoviesPageLimit || res.Pagination.TotalPages != 2 {
			t.Fatalf("max limit not enforced properly: res=%+v repoLimit=%d repoOffset=%d", res.Pagination, repo.lastLimit, repo.lastOffset)
		}

		if _, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Page: 0, Limit: 10}); !errors.Is(err, apperrors.ErrBadRequestData) {
			t.Fatalf("invalid page err = %v, want %v", err, apperrors.ErrBadRequestData)
		}
		if _, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Page: 1, Limit: -1}); !errors.Is(err, apperrors.ErrBadRequestData) {
			t.Fatalf("invalid limit err = %v, want %v", err, apperrors.ErrBadRequestData)
		}
		if _, err := svc.ListMovies(context.Background(), dto.MovieListQuery{Category: "InvalidCategory", Page: 1, Limit: 10}); !errors.Is(err, apperrors.ErrInvalidCategoryInput) {
			t.Fatalf("invalid category err = %v, want %v", err, apperrors.ErrInvalidCategoryInput)
		}
	})
}

func TestMovieServiceMovieActors(t *testing.T) {
	t.Run("AddActorToMovie validates role, trims character name, and propagates repo errors", func(t *testing.T) {
		repo := &fakeMovieRepo{}
		svc := &MovieService{MR: repo}

		charName := "  Dom Cobb  "
		if err := svc.AddActorToMovie(context.Background(), 5, dto.AddMovieActorReq{
			ActorID:       7,
			Role:          " star ",
			CharacterName: &charName,
		}); err != nil {
			t.Fatalf("AddActorToMovie failed: %v", err)
		}
		if repo.lastAddedActor.MovieID != 5 || repo.lastAddedActor.ActorID != 7 || repo.lastAddedActor.Role != "star" || repo.lastAddedActor.CharacterName == nil || *repo.lastAddedActor.CharacterName != "Dom Cobb" {
			t.Fatalf("unexpected movie actor passed to repo: %+v", repo.lastAddedActor)
		}

		// Whitespace-only character_name becomes nil
		blank := "   "
		if err := svc.AddActorToMovie(context.Background(), 5, dto.AddMovieActorReq{
			ActorID:       8,
			Role:          "guest",
			CharacterName: &blank,
		}); err != nil {
			t.Fatalf("AddActorToMovie blank char failed: %v", err)
		}
		if repo.lastAddedActor.CharacterName != nil {
			t.Fatalf("expected nil CharacterName for blank input, got %v", *repo.lastAddedActor.CharacterName)
		}

		// Invalid role rejected
		if err := svc.AddActorToMovie(context.Background(), 5, dto.AddMovieActorReq{
			ActorID: 7,
			Role:    "lead",
		}); !errors.Is(err, apperrors.ErrInvalidActorRole) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrInvalidActorRole)
		}

		// Propagates movie not found, actor not found, duplicate
		for _, wantErr := range []error{apperrors.ErrMovieNotFound, apperrors.ErrActorNotFound, apperrors.ErrActorAlreadyInMovie} {
			repo.addActorErr = wantErr
			err := svc.AddActorToMovie(context.Background(), 5, dto.AddMovieActorReq{ActorID: 7, Role: "star"})
			if !errors.Is(err, wantErr) {
				t.Fatalf("err = %v, want %v", err, wantErr)
			}
		}
	})

	t.Run("UpdateMovieActor validates fields and propagates ErrMovieActorNotFound", func(t *testing.T) {
		repo := &fakeMovieRepo{}
		svc := &MovieService{MR: repo}

		if err := svc.UpdateMovieActor(context.Background(), 5, 7, dto.UpdateMovieActorReq{}); !errors.Is(err, apperrors.ErrEmptyUpdate) {
			t.Fatalf("empty update err = %v, want %v", err, apperrors.ErrEmptyUpdate)
		}

		badRole := "cameo"
		if err := svc.UpdateMovieActor(context.Background(), 5, 7, dto.UpdateMovieActorReq{Role: &badRole}); !errors.Is(err, apperrors.ErrInvalidActorRole) {
			t.Fatalf("invalid role err = %v, want %v", err, apperrors.ErrInvalidActorRole)
		}

		role := "guest"
		charName := "  Eames  "
		if err := svc.UpdateMovieActor(context.Background(), 5, 7, dto.UpdateMovieActorReq{
			Role:          &role,
			CharacterName: &charName,
		}); err != nil {
			t.Fatalf("UpdateMovieActor failed: %v", err)
		}
		if repo.lastMovieID != 5 || repo.lastActorID != 7 || *repo.lastUpdateData.Role != "guest" || *repo.lastUpdateData.CharacterName != "Eames" {
			t.Fatalf("unexpected update data: movie=%d actor=%d data=%+v", repo.lastMovieID, repo.lastActorID, repo.lastUpdateData)
		}

		repo.updateActorErr = apperrors.ErrMovieActorNotFound
		if err := svc.UpdateMovieActor(context.Background(), 5, 99, dto.UpdateMovieActorReq{Role: &role}); !errors.Is(err, apperrors.ErrMovieActorNotFound) {
			t.Fatalf("missing relation err = %v, want %v", err, apperrors.ErrMovieActorNotFound)
		}
	})

	t.Run("RemoveActorFromMovie validates IDs and propagates ErrMovieActorNotFound", func(t *testing.T) {
		repo := &fakeMovieRepo{}
		svc := &MovieService{MR: repo}

		if err := svc.RemoveActorFromMovie(context.Background(), 5, 7); err != nil {
			t.Fatalf("RemoveActorFromMovie failed: %v", err)
		}
		if repo.lastMovieID != 5 || repo.lastActorID != 7 {
			t.Fatalf("unexpected IDs: movie=%d actor=%d", repo.lastMovieID, repo.lastActorID)
		}

		repo.removeActorErr = apperrors.ErrMovieActorNotFound
		if err := svc.RemoveActorFromMovie(context.Background(), 5, 99); !errors.Is(err, apperrors.ErrMovieActorNotFound) {
			t.Fatalf("missing relation err = %v, want %v", err, apperrors.ErrMovieActorNotFound)
		}
	})
}
