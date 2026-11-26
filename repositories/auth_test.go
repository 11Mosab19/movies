package repositories

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"io"
	"movies/apperrors"
	"movies/database"
	"strings"
	"sync"
	"testing"
	"time"
)

type stubTxState struct {
	mu            sync.Mutex
	commits       int
	rollbacks     int
	rowMode       string // "valid", "reused", "expired", "missing", "fail_insert"
	familyRevoked bool
}

type stubDriver struct {
	state *stubTxState
}

func (d *stubDriver) Open(name string) (driver.Conn, error) {
	return &stubConn{state: d.state}, nil
}

type stubConn struct {
	state *stubTxState
}

func (c *stubConn) Prepare(query string) (driver.Stmt, error) { return nil, nil }
func (c *stubConn) Close() error                              { return nil }
func (c *stubConn) Begin() (driver.Tx, error) {
	return c.BeginTx(context.Background(), driver.TxOptions{})
}
func (c *stubConn) BeginTx(ctx context.Context, opts driver.TxOptions) (driver.Tx, error) {
	return &stubTx{state: c.state}, nil
}

func (c *stubConn) QueryContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	c.state.mu.Lock()
	defer c.state.mu.Unlock()

	if strings.Contains(query, "FROM refresh_tokens") {
		switch c.state.rowMode {
		case "missing":
			return &stubRows{cols: []string{"id", "user_id", "family_id", "expires_at", "absolute_expires_at", "revoked_at", "replaced_by_hash"}}, nil
		case "reused":
			now := time.Now().UTC()
			return &stubRows{
				cols: []string{"id", "user_id", "family_id", "expires_at", "absolute_expires_at", "revoked_at", "replaced_by_hash"},
				rows: [][]driver.Value{{int64(1), int64(7), "11111111-1111-1111-1111-111111111111", now.Add(time.Hour), now.Add(time.Hour), now.Add(-time.Minute), "next-hash"}},
			}, nil
		case "expired":
			now := time.Now().UTC()
			return &stubRows{
				cols: []string{"id", "user_id", "family_id", "expires_at", "absolute_expires_at", "revoked_at", "replaced_by_hash"},
				rows: [][]driver.Value{{int64(1), int64(7), "11111111-1111-1111-1111-111111111111", now.Add(-time.Minute), now.Add(time.Hour), nil, nil}},
			}, nil
		default:
			now := time.Now().UTC()
			return &stubRows{
				cols: []string{"id", "user_id", "family_id", "expires_at", "absolute_expires_at", "revoked_at", "replaced_by_hash"},
				rows: [][]driver.Value{{int64(1), int64(7), "11111111-1111-1111-1111-111111111111", now.Add(time.Hour), now.Add(24 * time.Hour), nil, nil}},
			}, nil
		}
	}

	if strings.Contains(query, "FROM users") {
		return &stubRows{
			cols: []string{"email", "role", "full_name"},
			rows: [][]driver.Value{{"user@example.com", "user", "Alice"}},
		}, nil
	}

	return &stubRows{}, nil
}

func (c *stubConn) ExecContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	c.state.mu.Lock()
	defer c.state.mu.Unlock()

	if strings.Contains(query, "WHERE family_id") {
		c.state.familyRevoked = true
		return driver.RowsAffected(2), nil
	}
	if strings.Contains(query, "INSERT INTO refresh_tokens") && c.state.rowMode == "fail_insert" {
		return nil, errors.New("simulated insert failure")
	}
	if strings.Contains(query, "DELETE FROM refresh_tokens") {
		return driver.RowsAffected(3), nil
	}
	return driver.RowsAffected(1), nil
}

type stubTx struct {
	state *stubTxState
}

func (t *stubTx) Commit() error {
	t.state.mu.Lock()
	defer t.state.mu.Unlock()
	t.state.commits++
	return nil
}

func (t *stubTx) Rollback() error {
	t.state.mu.Lock()
	defer t.state.mu.Unlock()
	t.state.rollbacks++
	return nil
}

type stubRows struct {
	cols []string
	rows [][]driver.Value
	idx  int
}

func (r *stubRows) Columns() []string { return r.cols }
func (r *stubRows) Close() error      { return nil }
func (r *stubRows) Next(dest []driver.Value) error {
	if r.idx >= len(r.rows) {
		return io.EOF
	}
	copy(dest, r.rows[r.idx])
	r.idx++
	return nil
}

func openStubRepo(t *testing.T, mode string) (*AuthRepo, *stubTxState) {
	t.Helper()
	state := &stubTxState{rowMode: mode}
	connector := &stubConnector{driver: &stubDriver{state: state}}
	sqlDB := sql.OpenDB(connector)
	t.Cleanup(func() { _ = sqlDB.Close() })
	return &AuthRepo{DB: &database.Database{DB: sqlDB}}, state
}

type stubConnector struct {
	driver *stubDriver
}

func (c *stubConnector) Connect(ctx context.Context) (driver.Conn, error) {
	return c.driver.Open("")
}

func (c *stubConnector) Driver() driver.Driver {
	return c.driver
}

func TestAuthRepoRotateRefreshTokenTransactions(t *testing.T) {
	t.Run("successful atomic rotation commits transaction", func(t *testing.T) {
		repo, state := openStubRepo(t, "valid")
		res, err := repo.RotateRefreshToken(context.Background(), "old-hash", "new-hash", time.Now().UTC(), time.Hour)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if res.User.Id != 7 || res.User.Email != "user@example.com" {
			t.Fatalf("unexpected user result: %+v", res.User)
		}
		if state.commits != 1 {
			t.Fatalf("commits = %d, want 1", state.commits)
		}
	})

	t.Run("reuse detection revokes family and commits revocation", func(t *testing.T) {
		repo, state := openStubRepo(t, "reused")
		_, err := repo.RotateRefreshToken(context.Background(), "reused-hash", "new-hash", time.Now().UTC(), time.Hour)
		if !errors.Is(err, apperrors.ErrRefreshTokenReused) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrRefreshTokenReused)
		}
		if !state.familyRevoked || state.commits != 1 {
			t.Fatalf("expected family revocation to commit (revoked=%v commits=%d)", state.familyRevoked, state.commits)
		}
	})

	t.Run("insert failure rolls back transaction without committing", func(t *testing.T) {
		repo, state := openStubRepo(t, "fail_insert")
		_, err := repo.RotateRefreshToken(context.Background(), "old-hash", "new-hash", time.Now().UTC(), time.Hour)
		if err == nil {
			t.Fatalf("expected error on insert failure")
		}
		if state.commits != 0 || state.rollbacks != 1 {
			t.Fatalf("expected rollback without commit (commits=%d rollbacks=%d)", state.commits, state.rollbacks)
		}
	})

	t.Run("expired token rolls back and returns ErrRefreshTokenExpired", func(t *testing.T) {
		repo, state := openStubRepo(t, "expired")
		_, err := repo.RotateRefreshToken(context.Background(), "exp-hash", "new-hash", time.Now().UTC(), time.Hour)
		if !errors.Is(err, apperrors.ErrRefreshTokenExpired) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrRefreshTokenExpired)
		}
		if state.commits != 0 || state.rollbacks != 1 {
			t.Fatalf("expected rollback (commits=%d rollbacks=%d)", state.commits, state.rollbacks)
		}
	})

	t.Run("cleanup returns affected row count", func(t *testing.T) {
		repo, _ := openStubRepo(t, "valid")
		deleted, err := repo.CleanupExpiredRefreshTokens(context.Background(), time.Now().UTC(), 7*24*time.Hour)
		if err != nil {
			t.Fatalf("CleanupExpiredRefreshTokens failed: %v", err)
		}
		if deleted != 3 {
			t.Fatalf("deleted = %d, want 3", deleted)
		}
	})
}
