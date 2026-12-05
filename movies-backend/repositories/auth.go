package repositories

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"movies/apperrors"
	"movies/database"
	"movies/models"
	"time"
)

type AuthRepo struct {
	DB *database.Database
}

func (AR *AuthRepo) CreateRefreshToken(
	ctx context.Context,
	userID int,
	hashedToken string,
	familyID string,
	expiresAt time.Time,
	absoluteExpiresAt time.Time,
) error {
	query := `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, absolute_expires_at)
		VALUES ($1, $2, $3::uuid, $4, $5);`
	_, err := AR.DB.DB.ExecContext(ctx, query, userID, hashedToken, familyID, expiresAt.UTC(), absoluteExpiresAt.UTC())
	return err
}

func (AR *AuthRepo) RotateRefreshToken(
	ctx context.Context,
	oldTokenHash string,
	newTokenHash string,
	now time.Time,
	refreshTTL time.Duration,
) (models.RefreshRotationResult, error) {
	now = now.UTC()
	tx, err := AR.DB.DB.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return models.RefreshRotationResult{}, fmt.Errorf("begin refresh transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	var (
		tokenID           int64
		userID            int
		familyID          string
		expiresAt         time.Time
		absoluteExpiresAt time.Time
		revokedAt         sql.NullTime
		replacedByHash    sql.NullString
	)

	selectTokenQuery := `SELECT id, user_id, family_id::text, expires_at, absolute_expires_at, revoked_at, replaced_by_hash
		FROM refresh_tokens
		WHERE token_hash = $1
		FOR UPDATE;`
	err = tx.QueryRowContext(ctx, selectTokenQuery, oldTokenHash).Scan(
		&tokenID,
		&userID,
		&familyID,
		&expiresAt,
		&absoluteExpiresAt,
		&revokedAt,
		&replacedByHash,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return models.RefreshRotationResult{}, apperrors.ErrInvalidRefreshToken
		}
		return models.RefreshRotationResult{}, fmt.Errorf("lookup refresh token: %w", err)
	}

	if revokedAt.Valid || replacedByHash.Valid {
		revokeFamilyQuery := `UPDATE refresh_tokens
			SET revoked_at = COALESCE(revoked_at, $1)
			WHERE family_id = $2::uuid AND revoked_at IS NULL;`
		if _, err := tx.ExecContext(ctx, revokeFamilyQuery, now, familyID); err != nil {
			return models.RefreshRotationResult{}, fmt.Errorf("revoke reused token family: %w", err)
		}
		if err := tx.Commit(); err != nil {
			return models.RefreshRotationResult{}, fmt.Errorf("commit reused token family revocation: %w", err)
		}
		return models.RefreshRotationResult{
			User:     models.User{Id: userID},
			FamilyID: familyID,
		}, apperrors.ErrRefreshTokenReused
	}

	if !expiresAt.After(now) || !absoluteExpiresAt.After(now) {
		return models.RefreshRotationResult{}, apperrors.ErrRefreshTokenExpired
	}

	var user models.User
	selectUserQuery := `SELECT email, role, full_name FROM users WHERE id = $1;`
	err = tx.QueryRowContext(ctx, selectUserQuery, userID).Scan(&user.Email, &user.Role, &user.FullName)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return models.RefreshRotationResult{}, apperrors.ErrUnauthorized
		}
		return models.RefreshRotationResult{}, fmt.Errorf("lookup token user: %w", err)
	}
	user.Id = userID

	newExpiresAt := now.Add(refreshTTL)
	if newExpiresAt.After(absoluteExpiresAt) {
		newExpiresAt = absoluteExpiresAt
	}

	revokeOldQuery := `UPDATE refresh_tokens
		SET revoked_at = $1, replaced_by_hash = $2
		WHERE id = $3 AND revoked_at IS NULL AND replaced_by_hash IS NULL;`
	res, err := tx.ExecContext(ctx, revokeOldQuery, now, newTokenHash, tokenID)
	if err != nil {
		return models.RefreshRotationResult{}, fmt.Errorf("revoke old refresh token: %w", err)
	}
	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return models.RefreshRotationResult{}, fmt.Errorf("check revoked refresh token rows: %w", err)
	}
	if rowsAffected != 1 {
		return models.RefreshRotationResult{}, apperrors.ErrInvalidRefreshToken
	}

	insertNewQuery := `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, absolute_expires_at)
		VALUES ($1, $2, $3::uuid, $4, $5);`
	if _, err := tx.ExecContext(ctx, insertNewQuery, userID, newTokenHash, familyID, newExpiresAt, absoluteExpiresAt); err != nil {
		return models.RefreshRotationResult{}, fmt.Errorf("insert rotated refresh token: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return models.RefreshRotationResult{}, fmt.Errorf("commit refresh rotation: %w", err)
	}

	return models.RefreshRotationResult{
		User:      user,
		FamilyID:  familyID,
		ExpiresAt: newExpiresAt,
	}, nil
}

func (AR *AuthRepo) RevokeRefreshTokenFamily(ctx context.Context, hashedToken string, now time.Time) error {
	now = now.UTC()
	tx, err := AR.DB.DB.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return fmt.Errorf("begin logout revocation transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	var familyID string
	err = tx.QueryRowContext(
		ctx,
		`SELECT family_id::text FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE;`,
		hashedToken,
	).Scan(&familyID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return apperrors.ErrInvalidRefreshToken
		}
		return fmt.Errorf("lookup refresh token family: %w", err)
	}

	if _, err := tx.ExecContext(
		ctx,
		`UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, $1) WHERE family_id = $2::uuid AND revoked_at IS NULL;`,
		now,
		familyID,
	); err != nil {
		return fmt.Errorf("revoke refresh token family: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit logout revocation: %w", err)
	}
	return nil
}

// CleanupExpiredRefreshTokens removes expired tokens past the retention period
// while preserving tokens in active families and recently revoked tokens for reuse detection and auditing.
func (AR *AuthRepo) CleanupExpiredRefreshTokens(ctx context.Context, now time.Time, retention time.Duration) (int64, error) {
	now = now.UTC()
	cutoff := now.Add(-retention)

	query := `DELETE FROM refresh_tokens AS rt
		WHERE rt.expires_at < $1
			AND (rt.revoked_at IS NULL OR rt.revoked_at < $1)
			AND NOT EXISTS (
				SELECT 1
				FROM refresh_tokens AS active
				WHERE active.family_id = rt.family_id
					AND active.revoked_at IS NULL
					AND active.expires_at > $2
					AND active.absolute_expires_at > $2
			);`

	res, err := AR.DB.DB.ExecContext(ctx, query, cutoff, now)
	if err != nil {
		return 0, fmt.Errorf("cleanup expired refresh tokens: %w", err)
	}
	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("count cleaned refresh tokens: %w", err)
	}
	return rowsAffected, nil
}
