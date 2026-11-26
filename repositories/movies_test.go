package repositories

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"movies/database"
	"strings"
	"testing"
	"time"
)

type movieStubState struct {
	lastQuery string
	lastLimit int64
	failQuery bool
	rows      [][]driver.Value
}

type movieStubConnector struct {
	state *movieStubState
}

func (c *movieStubConnector) Connect(ctx context.Context) (driver.Conn, error) {
	return &movieStubConn{state: c.state}, nil
}

func (c *movieStubConnector) Driver() driver.Driver { return nil }

type movieStubConn struct {
	state *movieStubState
}

func (c *movieStubConn) Prepare(query string) (driver.Stmt, error) { return nil, nil }
func (c *movieStubConn) Close() error                              { return nil }
func (c *movieStubConn) Begin() (driver.Tx, error)                 { return nil, nil }

func (c *movieStubConn) QueryContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	c.state.lastQuery = query
	if len(args) > 0 {
		if lim, ok := args[0].Value.(int64); ok {
			c.state.lastLimit = lim
		}
	}
	if c.state.failQuery {
		return nil, errors.New("simulated query error")
	}
	return &stubRows{
		cols: []string{
			"id", "title", "story_line", "producer_name", "category",
			"release_date", "poster_url", "poster_public_id", "status",
			"imdb_rating", "internal_rating", "reviews_count",
		},
		rows: c.state.rows,
	}, nil
}

func openMovieStubRepo(t *testing.T, state *movieStubState) *MoviesRepo {
	t.Helper()
	sqlDB := sql.OpenDB(&movieStubConnector{state: state})
	t.Cleanup(func() { _ = sqlDB.Close() })
	return &MoviesRepo{DB: &database.Database{DB: sqlDB}}
}

func TestMoviesRepoGetPopularMovies(t *testing.T) {
	release := time.Date(2025, 5, 1, 0, 0, 0, 0, time.UTC)

	t.Run("queries parameterized limit and scans zero-review movies", func(t *testing.T) {
		state := &movieStubState{
			rows: [][]driver.Value{
				{int64(1), "Popular Film", "Story", "Producer", "Drama", release, "https://img/1.jpg", "pub-1", "released", 8.5, 9.2, int64(15)},
				{int64(2), "Zero Review Film", "Story 2", "Producer 2", "Action", release, "https://img/2.jpg", "", "released", nil, 0.0, int64(0)},
			},
		}
		repo := openMovieStubRepo(t, state)

		movies, err := repo.GetPopularMovies(context.Background(), 10)
		if err != nil {
			t.Fatalf("GetPopularMovies failed: %v", err)
		}
		if state.lastLimit != 10 {
			t.Fatalf("limit arg = %d, want 10", state.lastLimit)
		}
		for _, fragment := range []string{"LEFT JOIN reviews", "GROUP BY m.id", "ORDER BY reviews_count DESC, m.internal_rating DESC", "LIMIT $1"} {
			if !strings.Contains(state.lastQuery, fragment) {
				t.Fatalf("query missing %q:\n%s", fragment, state.lastQuery)
			}
		}
		if len(movies) != 2 {
			t.Fatalf("len(movies) = %d, want 2", len(movies))
		}
		if movies[0].Movie.Id != 1 || movies[0].ReviewsCount != 15 {
			t.Fatalf("unexpected first movie: %+v", movies[0])
		}
		if movies[1].Movie.Id != 2 || movies[1].ReviewsCount != 0 || movies[1].Movie.ImdbRating != nil {
			t.Fatalf("unexpected zero-review movie: %+v", movies[1])
		}
	})

	t.Run("non-positive limit defaults to 10", func(t *testing.T) {
		state := &movieStubState{}
		repo := openMovieStubRepo(t, state)

		if _, err := repo.GetPopularMovies(context.Background(), 0); err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if state.lastLimit != 10 {
			t.Fatalf("limit arg = %d, want default 10", state.lastLimit)
		}
	})

	t.Run("propagates database errors", func(t *testing.T) {
		state := &movieStubState{failQuery: true}
		repo := openMovieStubRepo(t, state)

		if _, err := repo.GetPopularMovies(context.Background(), 10); err == nil {
			t.Fatalf("expected error from failing DB query")
		}
	})
}
