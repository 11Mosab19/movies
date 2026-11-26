package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"movies/apperrors"
	"movies/dto"
	"movies/middlewares"
	"movies/services"

	"github.com/gin-gonic/gin"
)

type stubAuthService struct {
	createSessionFn func(ctx context.Context, user dto.UserRes) (services.SessionTokens, error)
	refreshFn       func(ctx context.Context, refreshToken string) (services.SessionTokens, error)
	logoutFn        func(ctx context.Context, refreshToken string) error
}

func (s *stubAuthService) CreateSession(ctx context.Context, user dto.UserRes) (services.SessionTokens, error) {
	return s.createSessionFn(ctx, user)
}

func (s *stubAuthService) Refresh(ctx context.Context, refreshToken string) (services.SessionTokens, error) {
	return s.refreshFn(ctx, refreshToken)
}

func (s *stubAuthService) Logout(ctx context.Context, refreshToken string) error {
	return s.logoutFn(ctx, refreshToken)
}

type stubAuthUserService struct {
	registerFn func(ctx context.Context, req dto.RegisterUserReq) (dto.UserRes, error)
	loginFn    func(ctx context.Context, req dto.LoginRequest) (dto.UserRes, error)
}

func (s *stubAuthUserService) RegisterUser(ctx context.Context, req dto.RegisterUserReq) (dto.UserRes, error) {
	return s.registerFn(ctx, req)
}

func (s *stubAuthUserService) Login(ctx context.Context, req dto.LoginRequest) (dto.UserRes, error) {
	return s.loginFn(ctx, req)
}

func assertNoTokensInJSON(t *testing.T, body string, sensitiveTokens ...string) {
	t.Helper()
	var parsed map[string]any
	if err := json.Unmarshal([]byte(body), &parsed); err != nil {
		t.Fatalf("response body is not valid JSON: %v (%s)", err, body)
	}
	for _, forbiddenKey := range []string{"access_token", "refresh_token", "token", "token_type", "hashed_token"} {
		if _, exists := parsed[forbiddenKey]; exists {
			t.Fatalf("JSON response must not contain %q key: %s", forbiddenKey, body)
		}
	}
	for _, secret := range sensitiveTokens {
		if secret != "" && strings.Contains(body, secret) {
			t.Fatalf("JSON response exposed sensitive token value: %s", body)
		}
	}
}

func findRefreshCookie(t *testing.T, recorder *httptest.ResponseRecorder) *http.Cookie {
	t.Helper()
	resp := recorder.Result()
	defer resp.Body.Close()
	for _, c := range resp.Cookies() {
		if c.Name == RefreshCookieName {
			return c
		}
	}
	t.Fatalf("expected %q cookie in Set-Cookie header, got %v", RefreshCookieName, resp.Header.Values("Set-Cookie"))
	return nil
}

func TestAuthHandlerTokenDeliveryDesign(t *testing.T) {
	gin.SetMode(gin.TestMode)

	const (
		issuedAccessToken   = "header-only.jwt.access-token"
		issuedRefreshToken  = "cookie-only-refresh-token-123456"
		rotatedAccessToken  = "header-only.jwt.rotated-access"
		rotatedRefreshToken = "cookie-only-rotated-refresh-7890"
	)

	cookieCfg := CookieConfig{
		Name:     RefreshCookieName,
		Path:     "/auth",
		Secure:   true,
		SameSite: http.SameSiteNoneMode,
	}

	handler := &AuthHandler{
		Cookie: cookieCfg,
		US: &stubAuthUserService{
			registerFn: func(ctx context.Context, req dto.RegisterUserReq) (dto.UserRes, error) {
				return dto.UserRes{Id: 10, Email: req.Email, Role: "user", FullName: req.FullName}, nil
			},
			loginFn: func(ctx context.Context, req dto.LoginRequest) (dto.UserRes, error) {
				return dto.UserRes{Id: 10, Email: req.Email, Role: "user", FullName: "Alice"}, nil
			},
		},
		AS: &stubAuthService{
			createSessionFn: func(ctx context.Context, user dto.UserRes) (services.SessionTokens, error) {
				return services.SessionTokens{
					AccessToken:      issuedAccessToken,
					RefreshToken:     issuedRefreshToken,
					RefreshExpiresAt: time.Now().Add(24 * time.Hour),
				}, nil
			},
			refreshFn: func(ctx context.Context, refreshToken string) (services.SessionTokens, error) {
				if refreshToken != issuedRefreshToken {
					return services.SessionTokens{}, apperrors.ErrRefreshTokenReused
				}
				return services.SessionTokens{
					AccessToken:      rotatedAccessToken,
					RefreshToken:     rotatedRefreshToken,
					RefreshExpiresAt: time.Now().Add(24 * time.Hour),
				}, nil
			},
			logoutFn: func(ctx context.Context, refreshToken string) error {
				return nil
			},
		},
	}

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())
	router.POST("/auth/register", handler.Register)
	router.POST("/auth/login", handler.Login)
	router.POST("/auth/refresh", handler.Refresh)
	router.POST("/auth/logout", handler.Logout)

	t.Run("register returns non-sensitive user data without tokens", func(t *testing.T) {
		body := bytes.NewBufferString(`{"email":"alice@example.com","password":"Password123","confirmation_password":"Password123","full_name":"Alice"}`)
		req := httptest.NewRequest(http.MethodPost, "/auth/register", body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusCreated {
			t.Fatalf("status = %d, want 201 (%s)", rec.Code, rec.Body.String())
		}
		if rec.Header().Get(AccessTokenHeader) != "" || len(rec.Result().Cookies()) != 0 {
			t.Fatalf("register must not issue tokens")
		}
		assertNoTokensInJSON(t, rec.Body.String())
	})

	t.Run("login delivers access token in header and refresh token in HttpOnly cookie", func(t *testing.T) {
		body := bytes.NewBufferString(`{"email":"alice@example.com","password":"Password123"}`)
		req := httptest.NewRequest(http.MethodPost, "/auth/login", body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (%s)", rec.Code, rec.Body.String())
		}
		if got := rec.Header().Get(AccessTokenHeader); got != issuedAccessToken {
			t.Fatalf("%s = %q, want %q", AccessTokenHeader, got, issuedAccessToken)
		}
		assertNoTokensInJSON(t, rec.Body.String(), issuedAccessToken, issuedRefreshToken)

		cookie := findRefreshCookie(t, rec)
		if cookie.Value != issuedRefreshToken {
			t.Fatalf("cookie value = %q, want %q", cookie.Value, issuedRefreshToken)
		}
		if !cookie.HttpOnly || !cookie.Secure || cookie.SameSite != http.SameSiteNoneMode || cookie.Path != "/auth" || cookie.MaxAge <= 0 {
			t.Fatalf("unexpected cookie attributes: %+v", cookie)
		}
	})

	t.Run("refresh reads cookie, rotates tokens in header and cookie, no tokens in JSON", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
		req.AddCookie(&http.Cookie{Name: RefreshCookieName, Value: issuedRefreshToken})
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (%s)", rec.Code, rec.Body.String())
		}
		if got := rec.Header().Get(AccessTokenHeader); got != rotatedAccessToken {
			t.Fatalf("%s = %q, want %q", AccessTokenHeader, got, rotatedAccessToken)
		}
		assertNoTokensInJSON(t, rec.Body.String(), rotatedAccessToken, rotatedRefreshToken, issuedRefreshToken)

		cookie := findRefreshCookie(t, rec)
		if cookie.Value != rotatedRefreshToken {
			t.Fatalf("rotated cookie value = %q, want %q", cookie.Value, rotatedRefreshToken)
		}
	})

	t.Run("refresh without cookie returns 401 without tokens", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("status = %d, want 401", rec.Code)
		}
		if rec.Header().Get(AccessTokenHeader) != "" {
			t.Fatalf("unexpected %s header on error", AccessTokenHeader)
		}
		assertNoTokensInJSON(t, rec.Body.String())
	})

	t.Run("refresh reuse failure clears cookie and returns 401", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/auth/refresh", nil)
		req.AddCookie(&http.Cookie{Name: RefreshCookieName, Value: "reused-token"})
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("status = %d, want 401", rec.Code)
		}
		cookie := findRefreshCookie(t, rec)
		if cookie.MaxAge >= 0 && cookie.Value != "" {
			t.Fatalf("expected cleared cookie on refresh failure, got %+v", cookie)
		}
		assertNoTokensInJSON(t, rec.Body.String())
	})

	t.Run("logout clears cookie with matching attributes and returns message only", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/auth/logout", nil)
		req.AddCookie(&http.Cookie{Name: RefreshCookieName, Value: issuedRefreshToken})
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if rec.Header().Get(AccessTokenHeader) != "" {
			t.Fatalf("unexpected %s header on logout", AccessTokenHeader)
		}
		cookie := findRefreshCookie(t, rec)
		if cookie.Value != "" || cookie.MaxAge >= 0 || !cookie.HttpOnly || !cookie.Secure || cookie.SameSite != http.SameSiteNoneMode || cookie.Path != "/auth" {
			t.Fatalf("expected cleared cookie with matching attributes, got %+v", cookie)
		}
		assertNoTokensInJSON(t, rec.Body.String(), issuedRefreshToken)
	})
}

func TestLoadCookieConfigFromEnv(t *testing.T) {
	t.Run("rejects SameSite=None without Secure", func(t *testing.T) {
		t.Setenv("APP_ENV", "development")
		t.Setenv("COOKIE_SECURE", "false")
		t.Setenv("COOKIE_SAMESITE", "none")

		if _, err := LoadCookieConfigFromEnv(); err == nil {
			t.Fatalf("expected error for SameSite=None with Secure=false")
		}
	})

	t.Run("defaults to Secure=true in production", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		t.Setenv("COOKIE_SECURE", "")
		t.Setenv("COOKIE_SAMESITE", "lax")
		t.Setenv("COOKIE_PATH", "")

		cfg, err := LoadCookieConfigFromEnv()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !cfg.Secure || cfg.SameSite != http.SameSiteLaxMode || cfg.Path != "/auth" {
			t.Fatalf("unexpected cookie config: %+v", cfg)
		}
	})
}
