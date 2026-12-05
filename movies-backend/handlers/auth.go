package handlers

import (
	"context"
	"errors"
	"fmt"
	"movies/apperrors"
	"movies/dto"
	"movies/services"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	AccessTokenHeader = "X-Access-Token"
	RefreshCookieName = "refresh_token"
	defaultCookiePath = "/auth"
)

type AuthServiceInterface interface {
	CreateSession(ctx context.Context, user dto.UserRes) (services.SessionTokens, error)
	Refresh(ctx context.Context, refreshToken string) (services.SessionTokens, error)
	Logout(ctx context.Context, refreshToken string) error
}

type AuthUserServiceInterface interface {
	RegisterUser(ctx context.Context, registerData dto.RegisterUserReq) (dto.UserRes, error)
	Login(ctx context.Context, loginData dto.LoginRequest) (dto.UserRes, error)
}

type CookieConfig struct {
	Name     string
	Path     string
	Domain   string
	Secure   bool
	SameSite http.SameSite
}

// LoadCookieConfigFromEnv reads refresh cookie attributes and enforces valid SameSite/Secure combinations.
func LoadCookieConfigFromEnv() (CookieConfig, error) {
	appEnv := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	secureDefault := appEnv != "development" && appEnv != "dev" && appEnv != "test"

	secure := secureDefault
	if rawSecure := strings.TrimSpace(os.Getenv("COOKIE_SECURE")); rawSecure != "" {
		parsed, err := strconv.ParseBool(rawSecure)
		if err != nil {
			return CookieConfig{}, fmt.Errorf("invalid COOKIE_SECURE %q: must be boolean", rawSecure)
		}
		secure = parsed
	}

	sameSite := http.SameSiteLaxMode
	switch strings.ToLower(strings.TrimSpace(os.Getenv("COOKIE_SAMESITE"))) {
	case "", "lax":
		sameSite = http.SameSiteLaxMode
	case "strict":
		sameSite = http.SameSiteStrictMode
	case "none":
		sameSite = http.SameSiteNoneMode
	default:
		return CookieConfig{}, errors.New("invalid COOKIE_SAMESITE: must be lax, strict, or none")
	}

	if sameSite == http.SameSiteNoneMode && !secure {
		return CookieConfig{}, errors.New("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")
	}

	cookiePath := strings.TrimSpace(os.Getenv("COOKIE_PATH"))
	if cookiePath == "" {
		cookiePath = defaultCookiePath
	}

	return CookieConfig{
		Name:     RefreshCookieName,
		Path:     cookiePath,
		Domain:   strings.TrimSpace(os.Getenv("COOKIE_DOMAIN")),
		Secure:   secure,
		SameSite: sameSite,
	}, nil
}

type AuthHandler struct {
	AS     AuthServiceInterface
	US     AuthUserServiceInterface
	Cookie CookieConfig
}

func (AH *AuthHandler) effectiveCookieConfig() CookieConfig {
	cfg := AH.Cookie
	if cfg.Name == "" {
		cfg.Name = RefreshCookieName
	}
	if cfg.Path == "" {
		cfg.Path = defaultCookiePath
	}
	if cfg.SameSite == 0 {
		cfg.SameSite = http.SameSiteLaxMode
	}
	return cfg
}

func (AH *AuthHandler) setRefreshCookie(c *gin.Context, token string, expiresAt time.Time) {
	cfg := AH.effectiveCookieConfig()
	maxAge := int(time.Until(expiresAt).Seconds())
	if maxAge < 0 {
		maxAge = 0
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     cfg.Name,
		Value:    token,
		Path:     cfg.Path,
		Domain:   cfg.Domain,
		Expires:  expiresAt.UTC(),
		MaxAge:   maxAge,
		Secure:   cfg.Secure,
		HttpOnly: true,
		SameSite: cfg.SameSite,
	})
}

func (AH *AuthHandler) clearRefreshCookie(c *gin.Context) {
	cfg := AH.effectiveCookieConfig()
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     cfg.Name,
		Value:    "",
		Path:     cfg.Path,
		Domain:   cfg.Domain,
		Expires:  time.Unix(0, 0).UTC(),
		MaxAge:   -1,
		Secure:   cfg.Secure,
		HttpOnly: true,
		SameSite: cfg.SameSite,
	})
}

func (AH *AuthHandler) Register(c *gin.Context) {
	ctx := c.Request.Context()

	var registerData dto.RegisterUserReq
	if err := c.ShouldBindJSON(&registerData); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	userRes, err := AH.US.RegisterUser(ctx, registerData)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusCreated, userRes)
}

func (AH *AuthHandler) Login(c *gin.Context) {
	ctx := c.Request.Context()

	var loginData dto.LoginRequest
	if err := c.ShouldBindJSON(&loginData); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	userRes, err := AH.US.Login(ctx, loginData)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	session, err := AH.AS.CreateSession(ctx, userRes)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Header(AccessTokenHeader, session.AccessToken)
	AH.setRefreshCookie(c, session.RefreshToken, session.RefreshExpiresAt)

	c.JSON(http.StatusOK, dto.LoginResponse{
		ID:       userRes.Id,
		Email:    userRes.Email,
		Role:     userRes.Role,
		FullName: userRes.FullName,
		Message:  "Logged in successfully",
	})
}

func (AH *AuthHandler) Refresh(c *gin.Context) {
	ctx := c.Request.Context()
	cfg := AH.effectiveCookieConfig()

	refreshToken, err := c.Cookie(cfg.Name)
	if err != nil || strings.TrimSpace(refreshToken) == "" {
		c.Error(apperrors.ErrInvalidRefreshToken)
		c.Abort()
		return
	}

	session, err := AH.AS.Refresh(ctx, refreshToken)
	if err != nil {
		AH.clearRefreshCookie(c)
		c.Error(err)
		c.Abort()
		return
	}

	c.Header(AccessTokenHeader, session.AccessToken)
	AH.setRefreshCookie(c, session.RefreshToken, session.RefreshExpiresAt)

	c.JSON(http.StatusOK, dto.MessageResponse{
		Message: "Token refreshed successfully",
	})
}

func (AH *AuthHandler) Logout(c *gin.Context) {
	ctx := c.Request.Context()
	cfg := AH.effectiveCookieConfig()

	refreshToken, err := c.Cookie(cfg.Name)
	if err == nil && strings.TrimSpace(refreshToken) != "" {
		if err := AH.AS.Logout(ctx, refreshToken); err != nil {
			AH.clearRefreshCookie(c)
			c.Error(err)
			c.Abort()
			return
		}
	}

	AH.clearRefreshCookie(c)
	c.JSON(http.StatusOK, dto.MessageResponse{
		Message: "Logged out successfully",
	})
}
