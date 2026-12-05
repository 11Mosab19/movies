package services

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"os"
	"strings"
	"testing"
	"time"

	"movies/apperrors"
	"movies/dto"
	"movies/models"
	"movies/util"

	"github.com/golang-jwt/jwt/v5"
)

type fakeAuthRepo struct {
	tokens map[string]*models.RefreshToken
}

func newFakeAuthRepo() *fakeAuthRepo {
	return &fakeAuthRepo{tokens: make(map[string]*models.RefreshToken)}
}

func (f *fakeAuthRepo) CreateRefreshToken(
	ctx context.Context,
	userID int,
	hashedToken string,
	familyID string,
	expiresAt time.Time,
	absoluteExpiresAt time.Time,
) error {
	f.tokens[hashedToken] = &models.RefreshToken{
		Id:                int64(len(f.tokens) + 1),
		UserID:            userID,
		FamilyID:          familyID,
		ExpiresAt:         expiresAt,
		AbsoluteExpiresAt: absoluteExpiresAt,
		HashedToken:       hashedToken,
	}
	return nil
}

func (f *fakeAuthRepo) RotateRefreshToken(
	ctx context.Context,
	oldTokenHash string,
	newTokenHash string,
	now time.Time,
	refreshTTL time.Duration,
) (models.RefreshRotationResult, error) {
	existing, ok := f.tokens[oldTokenHash]
	if !ok {
		return models.RefreshRotationResult{}, apperrors.ErrInvalidRefreshToken
	}

	if existing.RevokedAt != nil || existing.ReplacedByHash != nil {
		for _, tok := range f.tokens {
			if tok.FamilyID == existing.FamilyID && tok.RevokedAt == nil {
				t := now
				tok.RevokedAt = &t
			}
		}
		return models.RefreshRotationResult{
			User:     models.User{Id: existing.UserID},
			FamilyID: existing.FamilyID,
		}, apperrors.ErrRefreshTokenReused
	}

	if !existing.ExpiresAt.After(now) || !existing.AbsoluteExpiresAt.After(now) {
		return models.RefreshRotationResult{}, apperrors.ErrRefreshTokenExpired
	}

	newExpiresAt := now.Add(refreshTTL)
	if newExpiresAt.After(existing.AbsoluteExpiresAt) {
		newExpiresAt = existing.AbsoluteExpiresAt
	}

	revokedAt := now
	existing.RevokedAt = &revokedAt
	existing.ReplacedByHash = &newTokenHash

	f.tokens[newTokenHash] = &models.RefreshToken{
		Id:                int64(len(f.tokens) + 1),
		UserID:            existing.UserID,
		FamilyID:          existing.FamilyID,
		ExpiresAt:         newExpiresAt,
		AbsoluteExpiresAt: existing.AbsoluteExpiresAt,
		HashedToken:       newTokenHash,
	}

	return models.RefreshRotationResult{
		User: models.User{
			Id:       existing.UserID,
			Email:    "user@example.com",
			Role:     "user",
			FullName: "Test User",
		},
		FamilyID:  existing.FamilyID,
		ExpiresAt: newExpiresAt,
	}, nil
}

func (f *fakeAuthRepo) RevokeRefreshTokenFamily(ctx context.Context, hashedToken string, now time.Time) error {
	existing, ok := f.tokens[hashedToken]
	if !ok {
		return apperrors.ErrInvalidRefreshToken
	}
	for _, tok := range f.tokens {
		if tok.FamilyID == existing.FamilyID && tok.RevokedAt == nil {
			t := now
			tok.RevokedAt = &t
		}
	}
	return nil
}

func (f *fakeAuthRepo) CleanupExpiredRefreshTokens(ctx context.Context, now time.Time, retention time.Duration) (int64, error) {
	cutoff := now.Add(-retention)
	activeFamilies := make(map[string]bool)
	for _, tok := range f.tokens {
		if tok.RevokedAt == nil && tok.ExpiresAt.After(now) && tok.AbsoluteExpiresAt.After(now) {
			activeFamilies[tok.FamilyID] = true
		}
	}

	var deleted int64
	for hash, tok := range f.tokens {
		if activeFamilies[tok.FamilyID] {
			continue
		}
		if tok.ExpiresAt.Before(cutoff) && (tok.RevokedAt == nil || tok.RevokedAt.Before(cutoff)) {
			delete(f.tokens, hash)
			deleted++
		}
	}
	return deleted, nil
}

func TestLoadJWTSecretFromEnv(t *testing.T) {
	t.Run("missing secret", func(t *testing.T) {
		t.Setenv("SECRET_KEY", "placeholder")
		if err := os.Unsetenv("SECRET_KEY"); err != nil {
			t.Fatalf("unsetenv: %v", err)
		}

		_, err := LoadJWTSecretFromEnv()
		if !errors.Is(err, ErrJWTSecretMissing) {
			t.Fatalf("err = %v, want %v", err, ErrJWTSecretMissing)
		}
	})

	t.Run("empty secret", func(t *testing.T) {
		t.Setenv("SECRET_KEY", "")

		_, err := LoadJWTSecretFromEnv()
		if !errors.Is(err, ErrJWTSecretMissing) {
			t.Fatalf("err = %v, want %v", err, ErrJWTSecretMissing)
		}
	})

	t.Run("whitespace only secret", func(t *testing.T) {
		t.Setenv("SECRET_KEY", "                                ")

		_, err := LoadJWTSecretFromEnv()
		if !errors.Is(err, ErrJWTSecretMissing) {
			t.Fatalf("err = %v, want %v", err, ErrJWTSecretMissing)
		}
	})

	t.Run("secret shorter than 32 bytes", func(t *testing.T) {
		shortSecret := "short-secret-key-31-bytes-12345"
		t.Setenv("SECRET_KEY", shortSecret)

		_, err := LoadJWTSecretFromEnv()
		if !errors.Is(err, ErrJWTSecretTooShort) {
			t.Fatalf("err = %v, want %v", err, ErrJWTSecretTooShort)
		}
		if strings.Contains(err.Error(), shortSecret) {
			t.Fatalf("error message leaked secret value: %q", err.Error())
		}
	})

	t.Run("valid 32-byte secret", func(t *testing.T) {
		validSecret := "12345678901234567890123456789012"
		t.Setenv("SECRET_KEY", validSecret)

		secret, err := LoadJWTSecretFromEnv()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if len(secret) != 32 {
			t.Fatalf("secret len = %d, want 32", len(secret))
		}
	})
}

func TestNewAuthServiceAndTokenSigning(t *testing.T) {
	if _, err := NewAuthService(nil, nil, []byte("too-short")); !errors.Is(err, ErrJWTSecretTooShort) {
		t.Fatalf("NewAuthService err = %v, want %v", err, ErrJWTSecretTooShort)
	}

	secret := []byte("super-secure-32-byte-secret-key!")
	svc, err := NewAuthService(nil, nil, secret)
	if err != nil {
		t.Fatalf("unexpected error creating AuthService: %v", err)
	}

	secret[0] = 'X'
	t.Setenv("SECRET_KEY", "different-secret-that-should-not-be-used-here")

	token, err := svc.GenerateAccessToken(context.Background(), dto.UserRes{
		Id:   42,
		Role: "user",
	})
	if err != nil {
		t.Fatalf("GenerateAccessToken failed: %v", err)
	}

	claims, err := svc.VerifyToken(token.Key)
	if err != nil {
		t.Fatalf("VerifyToken failed: %v", err)
	}
	if claims.UserId != 42 || claims.Role != "user" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
}

func TestRefreshRotationReuseDetectionAndAbsoluteLifetime(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	repo := newFakeAuthRepo()
	currentTime := time.Date(2026, 11, 26, 12, 0, 0, 0, time.UTC)

	svc, err := NewAuthServiceWithConfig(nil, repo, secret, SessionConfig{
		RefreshTokenTTL:         24 * time.Hour,
		AbsoluteSessionLifetime: 48 * time.Hour,
	})
	if err != nil {
		t.Fatalf("NewAuthServiceWithConfig failed: %v", err)
	}
	svc.now = func() time.Time { return currentTime }

	session1, err := svc.CreateSession(context.Background(), dto.UserRes{
		Id:       7,
		Email:    "user@example.com",
		Role:     "user",
		FullName: "Test User",
	})
	if err != nil {
		t.Fatalf("CreateSession failed: %v", err)
	}

	// Advance 18h (within 24h refresh TTL): new expiry is 18h + 24h = 42h.
	currentTime = currentTime.Add(18 * time.Hour)
	session2, err := svc.Refresh(context.Background(), session1.RefreshToken)
	if err != nil {
		t.Fatalf("first Refresh failed: %v", err)
	}
	if session2.RefreshToken == session1.RefreshToken {
		t.Fatalf("expected rotated refresh token to differ from old token")
	}

	// Advance another 18h (total 36h): 36h + 24h = 60h > 48h absolute, must clamp to 48h.
	currentTime = currentTime.Add(18 * time.Hour)
	session3, err := svc.Refresh(context.Background(), session2.RefreshToken)
	if err != nil {
		t.Fatalf("second Refresh failed: %v", err)
	}
	expectedAbs := time.Date(2026, 11, 26, 12, 0, 0, 0, time.UTC).Add(48 * time.Hour)
	if !session3.RefreshExpiresAt.Equal(expectedAbs) {
		t.Fatalf("RefreshExpiresAt = %v, want clamped absolute %v", session3.RefreshExpiresAt, expectedAbs)
	}

	// Replay old rotated token session1 -> must detect reuse, revoke family, log without token leak!
	prevLogger := slog.Default()
	var logs bytes.Buffer
	slog.SetDefault(slog.New(slog.NewTextHandler(&logs, nil)))
	defer slog.SetDefault(prevLogger)

	_, err = svc.Refresh(context.Background(), session1.RefreshToken)
	if !errors.Is(err, apperrors.ErrRefreshTokenReused) {
		t.Fatalf("reused token err = %v, want %v", err, apperrors.ErrRefreshTokenReused)
	}
	logOutput := logs.String()
	if !strings.Contains(logOutput, "refresh_token_reuse_detected") {
		t.Fatalf("expected reuse security log, got %q", logOutput)
	}
	if strings.Contains(logOutput, session1.RefreshToken) || strings.Contains(logOutput, util.HashRefreshToken(session1.RefreshToken)) {
		t.Fatalf("security log leaked refresh token or hash: %q", logOutput)
	}

	// Subsequent attempt with newest token session3 must also fail because entire family was revoked.
	if _, err := svc.Refresh(context.Background(), session3.RefreshToken); !errors.Is(err, apperrors.ErrRefreshTokenReused) {
		t.Fatalf("family token after reuse err = %v, want %v", err, apperrors.ErrRefreshTokenReused)
	}
}

func TestRefreshExpiredAndAbsoluteLifetimeEnforcement(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	repo := newFakeAuthRepo()
	currentTime := time.Date(2026, 11, 26, 12, 0, 0, 0, time.UTC)

	svc, err := NewAuthServiceWithConfig(nil, repo, secret, SessionConfig{
		RefreshTokenTTL:         24 * time.Hour,
		AbsoluteSessionLifetime: 48 * time.Hour,
	})
	if err != nil {
		t.Fatalf("NewAuthServiceWithConfig failed: %v", err)
	}
	svc.now = func() time.Time { return currentTime }

	session, err := svc.CreateSession(context.Background(), dto.UserRes{Id: 9, Email: "a@b.com", Role: "user"})
	if err != nil {
		t.Fatalf("CreateSession failed: %v", err)
	}

	currentTime = currentTime.Add(25 * time.Hour)
	if _, err := svc.Refresh(context.Background(), session.RefreshToken); !errors.Is(err, apperrors.ErrRefreshTokenExpired) {
		t.Fatalf("expired token err = %v, want %v", err, apperrors.ErrRefreshTokenExpired)
	}
}

func TestLogoutRevokesFamily(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	repo := newFakeAuthRepo()
	svc, err := NewAuthService(nil, repo, secret)
	if err != nil {
		t.Fatalf("NewAuthService failed: %v", err)
	}

	session, err := svc.CreateSession(context.Background(), dto.UserRes{Id: 3, Email: "u@example.com", Role: "user"})
	if err != nil {
		t.Fatalf("CreateSession failed: %v", err)
	}

	if err := svc.Logout(context.Background(), session.RefreshToken); err != nil {
		t.Fatalf("Logout failed: %v", err)
	}
	if _, err := svc.Refresh(context.Background(), session.RefreshToken); !errors.Is(err, apperrors.ErrRefreshTokenReused) {
		t.Fatalf("Refresh after Logout err = %v, want %v", err, apperrors.ErrRefreshTokenReused)
	}

	// Idempotent logout on unknown token
	if err := svc.Logout(context.Background(), "non-existent-token"); err != nil {
		t.Fatalf("Logout unknown token err = %v, want nil", err)
	}
}

func TestLoadSessionConfigFromEnv(t *testing.T) {
	t.Setenv("ACCESS_TOKEN_TTL", "10m")
	t.Setenv("REFRESH_TOKEN_TTL", "48h")
	t.Setenv("ABSOLUTE_SESSION_LIFETIME", "24h")
	if _, err := LoadSessionConfigFromEnv(); err == nil {
		t.Fatalf("expected error when ABSOLUTE_SESSION_LIFETIME < REFRESH_TOKEN_TTL")
	}

	t.Setenv("ACCESS_TOKEN_TTL", "45m")
	t.Setenv("REFRESH_TOKEN_TTL", "24h")
	t.Setenv("ABSOLUTE_SESSION_LIFETIME", "720h")
	if _, err := LoadSessionConfigFromEnv(); err == nil {
		t.Fatalf("expected error when ACCESS_TOKEN_TTL > 30m")
	}

	t.Setenv("ACCESS_TOKEN_TTL", "10m")
	t.Setenv("REFRESH_TOKEN_TTL", "24h")
	t.Setenv("ABSOLUTE_SESSION_LIFETIME", "720h")
	cfg, err := LoadSessionConfigFromEnv()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.AccessTokenTTL != 10*time.Minute || cfg.RefreshTokenTTL != 24*time.Hour || cfg.AbsoluteSessionLifetime != 720*time.Hour {
		t.Fatalf("unexpected config: %+v", cfg)
	}
}

func TestAccessTokenLifetimeAndExpiration(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	fixedNow := time.Now().UTC().Truncate(time.Second)

	svc, err := NewAuthServiceWithConfig(nil, nil, secret, SessionConfig{
		AccessTokenTTL:          10 * time.Minute,
		RefreshTokenTTL:         24 * time.Hour,
		AbsoluteSessionLifetime: 48 * time.Hour,
	})
	if err != nil {
		t.Fatalf("NewAuthServiceWithConfig failed: %v", err)
	}
	svc.now = func() time.Time { return fixedNow }

	tok, err := svc.GenerateAccessToken(context.Background(), dto.UserRes{Id: 12, Role: "user"})
	if err != nil {
		t.Fatalf("GenerateAccessToken failed: %v", err)
	}

	claims, err := svc.VerifyToken(tok.Key)
	if err != nil {
		t.Fatalf("VerifyToken failed: %v", err)
	}
	if !claims.ExpiresAt.Time.Equal(fixedNow.Add(10 * time.Minute)) {
		t.Fatalf("exp = %v, want %v", claims.ExpiresAt.Time, fixedNow.Add(10*time.Minute))
	}

	// Expired access token must be rejected once time advances past exp
	svc.now = func() time.Time { return fixedNow.Add(10*time.Minute + time.Second) }
	if _, err := svc.VerifyToken(tok.Key); !errors.Is(err, apperrors.ErrUnauthorized) {
		t.Fatalf("expired access token err = %v, want %v", err, apperrors.ErrUnauthorized)
	}
}

func TestJWTClaimsAndVerificationSecurity(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	otherSecret := []byte("another-secure-32-byte-secret-k!")
	fixedNow := time.Now().UTC().Truncate(time.Second)

	svc, err := NewAuthServiceWithConfig(nil, nil, secret, SessionConfig{
		AccessTokenTTL:          15 * time.Minute,
		RefreshTokenTTL:         24 * time.Hour,
		AbsoluteSessionLifetime: 48 * time.Hour,
		JWTIssuer:               "movies-api",
		JWTAudience:             "movies-web",
	})
	if err != nil {
		t.Fatalf("NewAuthServiceWithConfig failed: %v", err)
	}
	svc.now = func() time.Time { return fixedNow }

	tok1, err := svc.GenerateAccessToken(context.Background(), dto.UserRes{Id: 55, Role: "admin"})
	if err != nil {
		t.Fatalf("GenerateAccessToken failed: %v", err)
	}
	tok2, err := svc.GenerateAccessToken(context.Background(), dto.UserRes{Id: 55, Role: "admin"})
	if err != nil {
		t.Fatalf("GenerateAccessToken 2 failed: %v", err)
	}

	claims1, err := svc.VerifyToken(tok1.Key)
	if err != nil {
		t.Fatalf("VerifyToken failed: %v", err)
	}
	claims2, err := svc.VerifyToken(tok2.Key)
	if err != nil {
		t.Fatalf("VerifyToken 2 failed: %v", err)
	}
	if claims1.ID == "" || claims2.ID == "" || claims1.ID == claims2.ID {
		t.Fatalf("expected unique non-empty jti claims, got %q and %q", claims1.ID, claims2.ID)
	}
	if claims1.Issuer != "movies-api" || len(claims1.Audience) != 1 || claims1.Audience[0] != "movies-web" {
		t.Fatalf("unexpected iss/aud: iss=%q aud=%v", claims1.Issuer, claims1.Audience)
	}

	signCustom := func(method jwt.SigningMethod, key any, claims models.Claims) string {
		t.Helper()
		s, signErr := jwt.NewWithClaims(method, claims).SignedString(key)
		if signErr != nil {
			t.Fatalf("signCustom: %v", signErr)
		}
		return s
	}

	validBase := models.Claims{
		UserId: 55,
		Role:   "admin",
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "jti-123",
			Issuer:    "movies-api",
			Audience:  jwt.ClaimStrings{"movies-web"},
			ExpiresAt: jwt.NewNumericDate(fixedNow.Add(10 * time.Minute)),
			IssuedAt:  jwt.NewNumericDate(fixedNow),
		},
	}

	t.Run("invalid signature rejected", func(t *testing.T) {
		badSig := signCustom(jwt.SigningMethodHS256, otherSecret, validBase)
		if _, err := svc.VerifyToken(badSig); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("wrong issuer rejected", func(t *testing.T) {
		badIssClaims := validBase
		badIssClaims.Issuer = "evil-issuer"
		badIss := signCustom(jwt.SigningMethodHS256, secret, badIssClaims)
		if _, err := svc.VerifyToken(badIss); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("wrong audience rejected", func(t *testing.T) {
		badAudClaims := validBase
		badAudClaims.Audience = jwt.ClaimStrings{"other-app"}
		badAud := signCustom(jwt.SigningMethodHS256, secret, badAudClaims)
		if _, err := svc.VerifyToken(badAud); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("missing jti rejected", func(t *testing.T) {
		noJTIClaims := validBase
		noJTIClaims.ID = ""
		noJTI := signCustom(jwt.SigningMethodHS256, secret, noJTIClaims)
		if _, err := svc.VerifyToken(noJTI); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("non-HS256 signing algorithm rejected (HS384 and alg=none)", func(t *testing.T) {
		hs384 := signCustom(jwt.SigningMethodHS384, secret, validBase)
		if _, err := svc.VerifyToken(hs384); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("HS384 err = %v, want %v", err, apperrors.ErrUnauthorized)
		}

		algNone := signCustom(jwt.SigningMethodNone, jwt.UnsafeAllowNoneSignatureType, validBase)
		if _, err := svc.VerifyToken(algNone); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("alg=none err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})
}

func TestCleanupPreservesReuseRecordsAndCleansOldExpiredTokens(t *testing.T) {
	secret := []byte("super-secure-32-byte-secret-key!")
	repo := newFakeAuthRepo()
	baseTime := time.Date(2026, 11, 1, 12, 0, 0, 0, time.UTC)
	now := baseTime

	svc, err := NewAuthServiceWithConfig(nil, repo, secret, SessionConfig{
		AccessTokenTTL:          15 * time.Minute,
		RefreshTokenTTL:         24 * time.Hour,
		AbsoluteSessionLifetime: 30 * 24 * time.Hour,
		RefreshTokenRetention:   7 * 24 * time.Hour,
		CleanupInterval:         time.Hour,
	})
	if err != nil {
		t.Fatalf("NewAuthServiceWithConfig failed: %v", err)
	}
	svc.now = func() time.Time { return now }

	// Active family rotated once -> old rotated token must be preserved even after 10 days while family is active
	activeSession, err := svc.CreateSession(context.Background(), dto.UserRes{Id: 1, Email: "a@b.com", Role: "user"})
	if err != nil {
		t.Fatalf("CreateSession active failed: %v", err)
	}
	now = baseTime.Add(12 * time.Hour)
	rotatedActive, err := svc.Refresh(context.Background(), activeSession.RefreshToken)
	if err != nil {
		t.Fatalf("Refresh active failed: %v", err)
	}

	// Dead family: expired long ago beyond retention
	deadHash := util.HashRefreshToken("dead-token-1")
	_ = repo.CreateRefreshToken(context.Background(), 2, deadHash, "22222222-2222-2222-2222-222222222222", baseTime.Add(-10*24*time.Hour), baseTime.Add(-10*24*time.Hour))

	// Recently revoked family within retention window -> must be preserved for auditing/reuse detection
	recentRevoked := baseTime.Add(-2 * 24 * time.Hour)
	recentHash := util.HashRefreshToken("recent-revoked-token")
	_ = repo.CreateRefreshToken(context.Background(), 3, recentHash, "33333333-3333-3333-3333-333333333333", baseTime.Add(-10*24*time.Hour), baseTime.Add(-10*24*time.Hour))
	repo.tokens[recentHash].RevokedAt = &recentRevoked

	// Keep activeSession's newest token alive by rotating every 12h or checking before its 24h TTL expires
	// Move now to baseTime + 20h (activeSession old rotated token expiresAt is baseTime+24h; let's expire old rotated token only)
	repo.tokens[util.HashRefreshToken(activeSession.RefreshToken)].ExpiresAt = baseTime.Add(-20 * 24 * time.Hour)
	repo.tokens[util.HashRefreshToken(activeSession.RefreshToken)].RevokedAt = &[]time.Time{baseTime.Add(-20 * 24 * time.Hour)}[0]

	deleted, err := svc.CleanupExpiredTokens(context.Background())
	if err != nil {
		t.Fatalf("CleanupExpiredTokens failed: %v", err)
	}
	if deleted != 1 {
		t.Fatalf("deleted = %d, want 1 (only dead token past retention)", deleted)
	}
	if _, ok := repo.tokens[deadHash]; ok {
		t.Fatalf("expected dead token past retention to be removed")
	}
	if _, ok := repo.tokens[recentHash]; !ok {
		t.Fatalf("expected recently revoked token within retention to be preserved")
	}
	if _, ok := repo.tokens[util.HashRefreshToken(activeSession.RefreshToken)]; !ok {
		t.Fatalf("expected rotated token of active family to be preserved for reuse detection")
	}
	if _, ok := repo.tokens[util.HashRefreshToken(rotatedActive.RefreshToken)]; !ok {
		t.Fatalf("expected active token to remain")
	}

	// Verify StartCleanupWorker stops cleanly when context cancels
	ctx, cancel := context.WithCancel(context.Background())
	done := svc.StartCleanupWorker(ctx, 10*time.Millisecond)
	time.Sleep(25 * time.Millisecond)
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatalf("cleanup worker did not exit on context cancel")
	}
}
