package repositories

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"movies/apperrors"
	"movies/database"
	"movies/models"
	"strings"
	"testing"
)

type reviewDriverConn struct {
	state *reviewTestState
}

type reviewTestState struct {
	lastQuery    string
	lastArgs     []driver.NamedValue
	rows         [][]driver.Value
	rowsAffected int64
	failQuery    bool
}

type reviewConnector struct {
	state *reviewTestState
}

func (c *reviewConnector) Connect(ctx context.Context) (driver.Conn, error) {
	return &reviewDriverConn{state: c.state}, nil
}
func (c *reviewConnector) Driver() driver.Driver { return nil }

func (c *reviewDriverConn) Prepare(query string) (driver.Stmt, error) { return nil, nil }
func (c *reviewDriverConn) Close() error                              { return nil }
func (c *reviewDriverConn) Begin() (driver.Tx, error)                 { return nil, nil }

func (c *reviewDriverConn) QueryContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	c.state.lastQuery = query
	c.state.lastArgs = args
	if c.state.failQuery {
		return nil, errors.New("simulated query error")
	}
	return &stubRows{
		cols: []string{"id", "user_id", "full_name", "rating", "review"},
		rows: c.state.rows,
	}, nil
}

func (c *reviewDriverConn) ExecContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	c.state.lastQuery = query
	c.state.lastArgs = args
	return driver.RowsAffected(c.state.rowsAffected), nil
}

func openReviewStubRepo(t *testing.T, state *reviewTestState) *ReviewRepo {
	t.Helper()
	sqlDB := sql.OpenDB(&reviewConnector{state: state})
	t.Cleanup(func() { _ = sqlDB.Close() })
	return &ReviewRepo{DB: &database.Database{DB: sqlDB}}
}

func TestReviewRepoGetMovieReviewsAndOwnership(t *testing.T) {
	t.Run("GetMovieReviews selects id and user_id without sensitive fields", func(t *testing.T) {
		state := &reviewTestState{
			rows: [][]driver.Value{
				{int64(15), int64(7), "John", 8.5, "Great movie!"},
			},
		}
		repo := openReviewStubRepo(t, state)

		reviews, err := repo.GetMovieReviews(context.Background(), 42)
		if err != nil {
			t.Fatalf("GetMovieReviews failed: %v", err)
		}
		if !strings.Contains(state.lastQuery, "r.id") || !strings.Contains(state.lastQuery, "r.user_id") {
			t.Fatalf("query must select r.id and r.user_id: %s", state.lastQuery)
		}
		lowerQuery := strings.ToLower(state.lastQuery)
		if strings.Contains(lowerQuery, "email") || strings.Contains(lowerQuery, "password") {
			t.Fatalf("query must not select sensitive user fields: %s", state.lastQuery)
		}
		if len(reviews) != 1 || reviews[0].ID != 15 || reviews[0].UserID != 7 || reviews[0].UserName != "John" {
			t.Fatalf("unexpected reviews: %+v", reviews)
		}
	})

	t.Run("UpdateReview enforces authenticated user_id ownership in WHERE clause", func(t *testing.T) {
		state := &reviewTestState{rowsAffected: 0}
		repo := openReviewStubRepo(t, state)
		text := "Updated text"

		err := repo.UpdateReview(context.Background(), 99, 15, models.UpdateReviewData{Review: &text})
		if !errors.Is(err, apperrors.ErrReviewNotFound) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrReviewNotFound)
		}
		if !strings.Contains(state.lastQuery, "WHERE id = $2 AND user_id = $3") {
			t.Fatalf("UpdateReview must enforce user_id ownership: %s", state.lastQuery)
		}
	})

	t.Run("DeleteReview enforces authenticated user_id ownership in WHERE clause", func(t *testing.T) {
		state := &reviewTestState{rowsAffected: 0}
		repo := openReviewStubRepo(t, state)

		err := repo.DeleteReview(context.Background(), 99, 15)
		if !errors.Is(err, apperrors.ErrReviewNotFound) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrReviewNotFound)
		}
		if !strings.Contains(state.lastQuery, "WHERE user_id=$1 AND id=$2") {
			t.Fatalf("DeleteReview must enforce user_id ownership: %s", state.lastQuery)
		}
	})
}
