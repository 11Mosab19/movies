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

type queryRecord struct {
	query string
	args  []any
}

type movieStubState struct {
	lastQuery   string
	lastLimit   int64
	failQuery   bool
	rows        [][]driver.Value
	queries     []queryRecord
	countResult int64
	movieByID   [][]driver.Value
	searchRows  [][]driver.Value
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
	argValues := make([]any, 0, len(args))
	for _, a := range args {
		argValues = append(argValues, a.Value)
	}
	c.state.queries = append(c.state.queries, queryRecord{query: query, args: argValues})

	if len(args) > 0 {
		if lim, ok := args[0].Value.(int64); ok {
			c.state.lastLimit = lim
		}
	}
	if c.state.failQuery {
		return nil, errors.New("simulated query error")
	}

	if strings.HasPrefix(query, "SELECT COUNT(*)") {
		return &stubRows{
			cols: []string{"count"},
			rows: [][]driver.Value{{c.state.countResult}},
		}, nil
	}

	if strings.Contains(query, "LEFT JOIN movie_actors") {
		return &stubRows{
			cols: []string{
				"id", "title", "story_line", "producer_name", "category",
				"release_date", "poster_url", "poster_public_id", "status",
				"imdb_rating", "internal_rating",
				"actor_id", "name", "image_url", "movie_id", "role", "character_name",
			},
			rows: c.state.movieByID,
		}, nil
	}

	if strings.Contains(query, "ORDER BY imdb_rating DESC NULLS LAST, internal_rating DESC, id ASC") {
		return &stubRows{
			cols: []string{
				"id", "title", "story_line", "producer_name", "category",
				"release_date", "poster_url", "poster_public_id", "status",
				"imdb_rating", "internal_rating",
			},
			rows: c.state.searchRows,
		}, nil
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

func TestMoviesRepoGetMovieByIdActorImages(t *testing.T) {
	release := time.Date(2024, 1, 10, 0, 0, 0, 0, time.UTC)

	t.Run("scans actor image_url and preserves actors with missing image", func(t *testing.T) {
		state := &movieStubState{
			movieByID: [][]driver.Value{
				{int64(5), "Inception", "Dream", "Emma", "Sci-Fi", release, "https://img/m.jpg", "mpub", "released", 8.8, 9.0, int64(10), "Leonardo DiCaprio", "https://cdn/leo.jpg", int64(5), "star", "Cobb"},
				{int64(5), "Inception", "Dream", "Emma", "Sci-Fi", release, "https://img/m.jpg", "mpub", "released", 8.8, 9.0, int64(11), "Actor No Image", "", int64(5), "guest", "Agent"},
			},
		}
		repo := openMovieStubRepo(t, state)

		res, err := repo.GetMovieById(context.Background(), 5)
		if err != nil {
			t.Fatalf("GetMovieById failed: %v", err)
		}
		if !strings.Contains(state.lastQuery, "COALESCE(a.image_url, '')") {
			t.Fatalf("query should select COALESCE(a.image_url, ''): %s", state.lastQuery)
		}
		if len(res.Actors) != 2 {
			t.Fatalf("len(Actors) = %d, want 2", len(res.Actors))
		}
		if res.Actors[0].ImageURL != "https://cdn/leo.jpg" {
			t.Fatalf("actor 0 ImageURL = %q, want https://cdn/leo.jpg", res.Actors[0].ImageURL)
		}
		if res.Actors[1].ActorId != 11 || res.Actors[1].ImageURL != "" {
			t.Fatalf("actor 1 without image unexpected: %+v", res.Actors[1])
		}
	})

	t.Run("preserves movie with zero actors", func(t *testing.T) {
		state := &movieStubState{
			movieByID: [][]driver.Value{
				{int64(6), "Solo Doc", "Doc", "Producer", "Documentary", release, "https://img/d.jpg", "", "released", nil, 0.0, nil, nil, nil, nil, nil, nil},
			},
		}
		repo := openMovieStubRepo(t, state)

		res, err := repo.GetMovieById(context.Background(), 6)
		if err != nil {
			t.Fatalf("GetMovieById failed: %v", err)
		}
		if res.Movie.Id != 6 || len(res.Actors) != 0 {
			t.Fatalf("unexpected movie with zero actors: %+v", res)
		}
	})
}

func TestMoviesRepoSearchMovies(t *testing.T) {
	release := time.Date(2023, 3, 1, 0, 0, 0, 0, time.UTC)

	t.Run("combines search and category in count and data queries with stable ordering", func(t *testing.T) {
		state := &movieStubState{
			countResult: 21,
			searchRows: [][]driver.Value{
				{int64(1), "Batman Begins", "Origin", "Syncopy", "Action", release, "https://img/b1.jpg", "", "released", 8.2, 8.8},
			},
		}
		repo := openMovieStubRepo(t, state)

		movies, total, err := repo.SearchMovies(context.Background(), "bat_100%", "Action", 10, 10)
		if err != nil {
			t.Fatalf("SearchMovies failed: %v", err)
		}
		if total != 21 || len(movies) != 1 || movies[0].Title != "Batman Begins" {
			t.Fatalf("unexpected SearchMovies result: total=%d movies=%+v", total, movies)
		}
		if len(state.queries) != 2 {
			t.Fatalf("expected 2 queries (count + data), got %d", len(state.queries))
		}

		countQ := state.queries[0]
		dataQ := state.queries[1]
		if !strings.Contains(countQ.query, `WHERE title ILIKE $1 ESCAPE '\' AND category = $2`) {
			t.Fatalf("count query filters mismatch: %s", countQ.query)
		}
		if !strings.Contains(dataQ.query, `WHERE title ILIKE $1 ESCAPE '\' AND category = $2 ORDER BY imdb_rating DESC NULLS LAST, internal_rating DESC, id ASC LIMIT $3 OFFSET $4`) {
			t.Fatalf("data query mismatch: %s", dataQ.query)
		}
		if len(countQ.args) != 2 || countQ.args[0] != `%bat\_100\%%` || countQ.args[1] != "Action" {
			t.Fatalf("unexpected count filter args: %+v", countQ.args)
		}
		if len(dataQ.args) != 4 || dataQ.args[2] != int64(10) || dataQ.args[3] != int64(10) {
			t.Fatalf("unexpected data query args: %+v", dataQ.args)
		}
	})

	t.Run("no filters queries all movies with LIMIT and OFFSET", func(t *testing.T) {
		state := &movieStubState{
			countResult: 3,
			searchRows: [][]driver.Value{
				{int64(1), "Movie 1", "S", "P", "Drama", release, "u", "", "released", 7.0, 7.0},
			},
		}
		repo := openMovieStubRepo(t, state)

		_, total, err := repo.SearchMovies(context.Background(), "", "", 10, 0)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if total != 3 {
			t.Fatalf("total = %d, want 3", total)
		}
		if strings.Contains(state.queries[0].query, "WHERE") || strings.Contains(state.queries[1].query, "WHERE") {
			t.Fatalf("expected no WHERE clause when filters are empty: %+v", state.queries)
		}
		if !strings.Contains(state.queries[1].query, "LIMIT $1 OFFSET $2") {
			t.Fatalf("expected LIMIT $1 OFFSET $2, got %s", state.queries[1].query)
		}
	})

	t.Run("zero count skips data query and returns empty slice", func(t *testing.T) {
		state := &movieStubState{countResult: 0}
		repo := openMovieStubRepo(t, state)

		movies, total, err := repo.SearchMovies(context.Background(), "none", "", 10, 0)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if total != 0 || len(movies) != 0 || len(state.queries) != 1 {
			t.Fatalf("expected empty result with 1 query, got total=%d len=%d queries=%d", total, len(movies), len(state.queries))
		}
	})
}
