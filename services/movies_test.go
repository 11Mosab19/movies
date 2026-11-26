package services

import (
	"context"
	"errors"
	"movies/models"
	"testing"
)

type fakeMovieRepo struct {
	popularMovies  []models.PopularMovie
	topRatedMovies []models.Movie
	upcomingMovies []models.Movie
	popularErr     error
	topRatedErr    error
	upcomingErr    error
	popularLimit   int
	topRatedCalled bool
	upcomingCalled bool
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
	return models.MovieWithActors{}, nil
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
		// Mutating returned categories must not affect package slice.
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
