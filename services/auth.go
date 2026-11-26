package services

import (
	"context"
	"errors"
	"fmt"
	"movies/apperrors"
	"movies/dto"
	"movies/logging"
	"movies/models"
	"movies/util"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const (
	minJWTSecretBytes              = 32
	defaultAccessTokenTTL          = 15 * time.Minute
	maxAccessTokenTTL              = 30 * time.Minute
	defaultRefreshTokenTTL         = 7 * 24 * time.Hour
	defaultAbsoluteSessionLifetime = 90 * 24 * time.Hour
	defaultRefreshTokenRetention   = 7 * 24 * time.Hour
	defaultCleanupInterval         = time.Hour
	defaultJWTIssuer               = "movies-backend"
	defaultJWTAudience             = "movies-frontend"
)

var (
	ErrJWTSecretMissing  = errors.New("SECRET_KEY is required and must not be empty")
	ErrJWTSecretTooShort = fmt.Errorf("SECRET_KEY must be at least %d bytes", minJWTSecretBytes)
)

type AuthRepository interface {
	CreateRefreshToken(
		ctx context.Context,
		userID int,
		hashedToken string,
		familyID string,
		expiresAt time.Time,
		absoluteExpiresAt time.Time,
	) error
	RotateRefreshToken(
		ctx context.Context,
		oldTokenHash string,
		newTokenHash string,
		now time.Time,
		refreshTTL time.Duration,
	) (models.RefreshRotationResult, error)
	RevokeRefreshTokenFamily(ctx context.Context, hashedToken string, now time.Time) error
	CleanupExpiredRefreshTokens(ctx context.Context, now time.Time, retention time.Duration) (int64, error)
}

type UserLookupRepository interface {
	GetUserById(ctx context.Context, userID int) (models.User, error)
}

type SessionConfig struct {
	AccessTokenTTL          time.Duration
	RefreshTokenTTL         time.Duration
	AbsoluteSessionLifetime time.Duration
	RefreshTokenRetention   time.Duration
	CleanupInterval         time.Duration
	JWTIssuer               string
	JWTAudience             string
}

type SessionTokens struct {
	AccessToken      string
	RefreshToken     string
	RefreshExpiresAt time.Time
}

type AuthService struct {
	US                      UserLookupRepository
	AR                      AuthRepository
	jwtSecret               []byte
	accessTokenTTL          time.Duration
	refreshTokenTTL         time.Duration
	absoluteSessionLifetime time.Duration
	refreshTokenRetention   time.Duration
	cleanupInterval         time.Duration
	jwtIssuer               string
	jwtAudience             string
	now                     func() time.Time
}

// ValidateJWTSecret ensures the JWT signing secret is present and meets the minimum byte length.
func ValidateJWTSecret(secret string) ([]byte, error) {
	if strings.TrimSpace(secret) == "" {
		return nil, ErrJWTSecretMissing
	}
	secretBytes := []byte(secret)
	if len(secretBytes) < minJWTSecretBytes {
		return nil, ErrJWTSecretTooShort
	}
	copied := make([]byte, len(secretBytes))
	copy(copied, secretBytes)
	return copied, nil
}

// LoadJWTSecretFromEnv reads and validates SECRET_KEY from the process environment once at startup.
func LoadJWTSecretFromEnv() ([]byte, error) {
	secret, exists := os.LookupEnv("SECRET_KEY")
	if !exists {
		return nil, ErrJWTSecretMissing
	}
	return ValidateJWTSecret(secret)
}

// LoadSessionConfigFromEnv loads access, refresh, and absolute session lifetime settings from the environment.
func LoadSessionConfigFromEnv() (SessionConfig, error) {
	cfg := SessionConfig{
		AccessTokenTTL:          defaultAccessTokenTTL,
		RefreshTokenTTL:         defaultRefreshTokenTTL,
		AbsoluteSessionLifetime: defaultAbsoluteSessionLifetime,
		RefreshTokenRetention:   defaultRefreshTokenRetention,
		CleanupInterval:         defaultCleanupInterval,
		JWTIssuer:               defaultJWTIssuer,
		JWTAudience:             defaultJWTAudience,
	}

	if raw := strings.TrimSpace(os.Getenv("ACCESS_TOKEN_TTL")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d <= 0 || d > maxAccessTokenTTL {
			return SessionConfig{}, fmt.Errorf("invalid ACCESS_TOKEN_TTL %q: must be > 0 and <= %s", raw, maxAccessTokenTTL)
		}
		cfg.AccessTokenTTL = d
	}

	if raw := strings.TrimSpace(os.Getenv("REFRESH_TOKEN_TTL")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d <= 0 {
			return SessionConfig{}, fmt.Errorf("invalid REFRESH_TOKEN_TTL %q: must be a positive Go duration", raw)
		}
		cfg.RefreshTokenTTL = d
	}

	if raw := strings.TrimSpace(os.Getenv("ABSOLUTE_SESSION_LIFETIME")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d <= 0 {
			return SessionConfig{}, fmt.Errorf("invalid ABSOLUTE_SESSION_LIFETIME %q: must be a positive Go duration", raw)
		}
		cfg.AbsoluteSessionLifetime = d
	}

	if cfg.AbsoluteSessionLifetime < cfg.RefreshTokenTTL {
		return SessionConfig{}, errors.New("ABSOLUTE_SESSION_LIFETIME must be greater than or equal to REFRESH_TOKEN_TTL")
	}

	if raw := strings.TrimSpace(os.Getenv("REFRESH_TOKEN_RETENTION")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d < 0 {
			return SessionConfig{}, fmt.Errorf("invalid REFRESH_TOKEN_RETENTION %q: must be a non-negative Go duration", raw)
		}
		cfg.RefreshTokenRetention = d
	}

	if raw := strings.TrimSpace(os.Getenv("REFRESH_TOKEN_CLEANUP_INTERVAL")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d <= 0 {
			return SessionConfig{}, fmt.Errorf("invalid REFRESH_TOKEN_CLEANUP_INTERVAL %q: must be a positive Go duration", raw)
		}
		cfg.CleanupInterval = d
	}

	if raw := strings.TrimSpace(os.Getenv("JWT_ISSUER")); raw != "" {
		cfg.JWTIssuer = raw
	}
	if raw := strings.TrimSpace(os.Getenv("JWT_AUDIENCE")); raw != "" {
		cfg.JWTAudience = raw
	}

	return cfg, nil
}

// NewAuthService constructs an AuthService with a validated JWT signing secret and default session lifetimes.
func NewAuthService(us UserLookupRepository, ar AuthRepository, jwtSecret []byte) (*AuthService, error) {
	return NewAuthServiceWithConfig(us, ar, jwtSecret, SessionConfig{
		AccessTokenTTL:          defaultAccessTokenTTL,
		RefreshTokenTTL:         defaultRefreshTokenTTL,
		AbsoluteSessionLifetime: defaultAbsoluteSessionLifetime,
		RefreshTokenRetention:   defaultRefreshTokenRetention,
		CleanupInterval:         defaultCleanupInterval,
		JWTIssuer:               defaultJWTIssuer,
		JWTAudience:             defaultJWTAudience,
	})
}

// NewAuthServiceWithConfig constructs an AuthService with validated secret and explicit session lifetimes.
func NewAuthServiceWithConfig(
	us UserLookupRepository,
	ar AuthRepository,
	jwtSecret []byte,
	cfg SessionConfig,
) (*AuthService, error) {
	if len(jwtSecret) < minJWTSecretBytes {
		return nil, ErrJWTSecretTooShort
	}
	if cfg.AccessTokenTTL <= 0 {
		cfg.AccessTokenTTL = defaultAccessTokenTTL
	}
	if cfg.AccessTokenTTL > maxAccessTokenTTL {
		return nil, fmt.Errorf("ACCESS_TOKEN_TTL must be <= %s", maxAccessTokenTTL)
	}
	if cfg.RefreshTokenTTL <= 0 {
		cfg.RefreshTokenTTL = defaultRefreshTokenTTL
	}
	if cfg.AbsoluteSessionLifetime <= 0 {
		cfg.AbsoluteSessionLifetime = defaultAbsoluteSessionLifetime
	}
	if cfg.AbsoluteSessionLifetime < cfg.RefreshTokenTTL {
		return nil, errors.New("ABSOLUTE_SESSION_LIFETIME must be greater than or equal to REFRESH_TOKEN_TTL")
	}
	if cfg.RefreshTokenRetention < 0 {
		return nil, errors.New("REFRESH_TOKEN_RETENTION must be non-negative")
	}
	if cfg.RefreshTokenRetention == 0 {
		cfg.RefreshTokenRetention = defaultRefreshTokenRetention
	}
	if cfg.CleanupInterval <= 0 {
		cfg.CleanupInterval = defaultCleanupInterval
	}
	if strings.TrimSpace(cfg.JWTIssuer) == "" {
		cfg.JWTIssuer = defaultJWTIssuer
	}
	if strings.TrimSpace(cfg.JWTAudience) == "" {
		cfg.JWTAudience = defaultJWTAudience
	}

	copied := make([]byte, len(jwtSecret))
	copy(copied, jwtSecret)

	return &AuthService{
		US:                      us,
		AR:                      ar,
		jwtSecret:               copied,
		accessTokenTTL:          cfg.AccessTokenTTL,
		refreshTokenTTL:         cfg.RefreshTokenTTL,
		absoluteSessionLifetime: cfg.AbsoluteSessionLifetime,
		refreshTokenRetention:   cfg.RefreshTokenRetention,
		cleanupInterval:         cfg.CleanupInterval,
		jwtIssuer:               cfg.JWTIssuer,
		jwtAudience:             cfg.JWTAudience,
		now:                     time.Now,
	}, nil
}

func (AS *AuthService) currentTime() time.Time {
	if AS.now != nil {
		return AS.now().UTC()
	}
	return time.Now().UTC()
}

func (AS *AuthService) GenerateAccessToken(ctx context.Context, UserData dto.UserRes) (dto.Token, error) {
	if len(AS.jwtSecret) < minJWTSecretBytes {
		return dto.Token{}, errors.New("sign access token: JWT secret is not configured")
	}
	ttl := AS.accessTokenTTL
	if ttl <= 0 {
		ttl = defaultAccessTokenTTL
	}
	issuer := AS.jwtIssuer
	if issuer == "" {
		issuer = defaultJWTIssuer
	}
	audience := AS.jwtAudience
	if audience == "" {
		audience = defaultJWTAudience
	}
	now := AS.currentTime()
	claims := models.Claims{
		UserId: UserData.Id,
		Role:   UserData.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        uuid.NewString(),
			Issuer:    issuer,
			Audience:  jwt.ClaimStrings{audience},
			Subject:   strconv.Itoa(UserData.Id),
			NotBefore: jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
			IssuedAt:  jwt.NewNumericDate(now),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(AS.jwtSecret)
	if err != nil {
		return dto.Token{}, fmt.Errorf("sign access token: %w", err)
	}
	return dto.Token{Key: tokenString}, nil
}

func (AS *AuthService) VerifyToken(TokenString string) (*models.Claims, error) {
	if len(AS.jwtSecret) < minJWTSecretBytes {
		return &models.Claims{}, apperrors.ErrUnauthorized
	}
	issuer := AS.jwtIssuer
	if issuer == "" {
		issuer = defaultJWTIssuer
	}
	audience := AS.jwtAudience
	if audience == "" {
		audience = defaultJWTAudience
	}

	VerifiedClaims := &models.Claims{}
	Returned, err := jwt.ParseWithClaims(
		TokenString,
		VerifiedClaims,
		func(t *jwt.Token) (any, error) {
			if t.Method.Alg() != jwt.SigningMethodHS256.Alg() {
				return nil, apperrors.ErrUnsupportedAuthenticationMethod
			}
			return AS.jwtSecret, nil
		},
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithIssuer(issuer),
		jwt.WithAudience(audience),
		jwt.WithExpirationRequired(),
		jwt.WithTimeFunc(AS.currentTime),
	)
	if err != nil {
		return &models.Claims{}, apperrors.ErrUnauthorized
	}
	if !Returned.Valid || VerifiedClaims.ID == "" || VerifiedClaims.UserId <= 0 || strings.TrimSpace(VerifiedClaims.Role) == "" {
		return &models.Claims{}, apperrors.ErrUnauthorized
	}
	return VerifiedClaims, nil
}

func (AS *AuthService) CreateSession(ctx context.Context, user dto.UserRes) (SessionTokens, error) {
	accessToken, err := AS.GenerateAccessToken(ctx, user)
	if err != nil {
		return SessionTokens{}, err
	}

	refreshToken, err := util.GenerateRefreshTokenString()
	if err != nil {
		return SessionTokens{}, err
	}

	now := AS.currentTime()
	absoluteExpiresAt := now.Add(AS.absoluteSessionLifetime)
	expiresAt := now.Add(AS.refreshTokenTTL)
	if expiresAt.After(absoluteExpiresAt) {
		expiresAt = absoluteExpiresAt
	}

	familyID := uuid.NewString()
	if err := AS.AR.CreateRefreshToken(
		ctx,
		user.Id,
		util.HashRefreshToken(refreshToken),
		familyID,
		expiresAt,
		absoluteExpiresAt,
	); err != nil {
		return SessionTokens{}, err
	}

	return SessionTokens{
		AccessToken:      accessToken.Key,
		RefreshToken:     refreshToken,
		RefreshExpiresAt: expiresAt,
	}, nil
}

func (AS *AuthService) Refresh(ctx context.Context, refreshToken string) (SessionTokens, error) {
	if strings.TrimSpace(refreshToken) == "" {
		return SessionTokens{}, apperrors.ErrInvalidRefreshToken
	}

	newRefreshToken, err := util.GenerateRefreshTokenString()
	if err != nil {
		return SessionTokens{}, err
	}

	oldHash := util.HashRefreshToken(refreshToken)
	newHash := util.HashRefreshToken(newRefreshToken)
	now := AS.currentTime()

	rotationResult, err := AS.AR.RotateRefreshToken(ctx, oldHash, newHash, now, AS.refreshTokenTTL)
	if err != nil {
		if errors.Is(err, apperrors.ErrRefreshTokenReused) {
			logging.Security(
				"refresh_token_reuse_detected",
				"user_id", rotationResult.User.Id,
				"family_id", rotationResult.FamilyID,
			)
		}
		return SessionTokens{}, err
	}

	userDTO := dto.UserRes{
		Id:       rotationResult.User.Id,
		Email:    rotationResult.User.Email,
		Role:     rotationResult.User.Role,
		FullName: rotationResult.User.FullName,
	}

	accessToken, err := AS.GenerateAccessToken(ctx, userDTO)
	if err != nil {
		return SessionTokens{}, err
	}

	return SessionTokens{
		AccessToken:      accessToken.Key,
		RefreshToken:     newRefreshToken,
		RefreshExpiresAt: rotationResult.ExpiresAt,
	}, nil
}

func (AS *AuthService) Logout(ctx context.Context, refreshToken string) error {
	if strings.TrimSpace(refreshToken) == "" {
		return nil
	}

	err := AS.AR.RevokeRefreshTokenFamily(ctx, util.HashRefreshToken(refreshToken), AS.currentTime())
	if errors.Is(err, apperrors.ErrInvalidRefreshToken) {
		return nil
	}
	return err
}

// CleanupExpiredTokens removes expired tokens past the configured retention window.
func (AS *AuthService) CleanupExpiredTokens(ctx context.Context) (int64, error) {
	if AS.AR == nil {
		return 0, errors.New("auth repository is not configured")
	}
	retention := AS.refreshTokenRetention
	if retention <= 0 {
		retention = defaultRefreshTokenRetention
	}
	return AS.AR.CleanupExpiredRefreshTokens(ctx, AS.currentTime(), retention)
}

// StartCleanupWorker periodically removes expired tokens until ctx is canceled.
func (AS *AuthService) StartCleanupWorker(ctx context.Context, interval time.Duration) <-chan struct{} {
	if interval <= 0 {
		interval = AS.cleanupInterval
		if interval <= 0 {
			interval = defaultCleanupInterval
		}
	}

	done := make(chan struct{})
	go func() {
		defer close(done)
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				cleanupCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
				_, err := AS.CleanupExpiredTokens(cleanupCtx)
				cancel()
				if err != nil && !errors.Is(err, context.Canceled) {
					logging.Error("auth", "cleanup expired refresh tokens", err)
				}
			}
		}
	}()
	return done
}
