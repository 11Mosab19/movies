package middlewares

import (
	"context"
	"errors"
	"movies/apperrors"
	"movies/dto"
	"movies/services"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestRequireRole(t *testing.T) {
	gin.SetMode(gin.TestMode)
	requireAdmin := (&AuthMiddleware{}).RequireRole("admin")

	tests := []struct {
		name        string
		role        any
		setRole     bool
		wantError   *apperrors.AppError
		wantAborted bool
	}{
		{
			name:        "missing role",
			wantError:   apperrors.ErrUnauthorized,
			wantAborted: true,
		},
		{
			name:        "invalid role type",
			role:        1,
			setRole:     true,
			wantError:   apperrors.ErrUnauthorized,
			wantAborted: true,
		},
		{
			name:        "regular user",
			role:        "user",
			setRole:     true,
			wantError:   apperrors.ErrForbidden,
			wantAborted: true,
		},
		{
			name:        "admin user",
			role:        "admin",
			setRole:     true,
			wantAborted: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			if tt.setRole {
				c.Set("Role", tt.role)
			}

			requireAdmin(c)

			if c.IsAborted() != tt.wantAborted {
				t.Fatalf("aborted = %v, want %v", c.IsAborted(), tt.wantAborted)
			}
			if tt.wantError == nil {
				if len(c.Errors) != 0 {
					t.Fatalf("unexpected error: %v", c.Errors.Last())
				}
				return
			}

			if len(c.Errors) != 1 {
				t.Fatalf("error count = %d, want 1", len(c.Errors))
			}

			var appErr *apperrors.AppError
			if !errors.As(c.Errors.Last().Err, &appErr) {
				t.Fatalf("error type = %T, want *apperrors.AppError", c.Errors.Last().Err)
			}
			if appErr.Code != tt.wantError.Code {
				t.Fatalf("error code = %d, want %d", appErr.Code, tt.wantError.Code)
			}
		})
	}
}

func TestLoginRequired(t *testing.T) {
	gin.SetMode(gin.TestMode)

	authSvc, err := services.NewAuthService(nil, nil, []byte("super-secure-32-byte-secret-key!"))
	if err != nil {
		t.Fatalf("NewAuthService failed: %v", err)
	}
	validTok, err := authSvc.GenerateAccessToken(context.Background(), dto.UserRes{Id: 99, Role: "admin"})
	if err != nil {
		t.Fatalf("GenerateAccessToken failed: %v", err)
	}

	am := &AuthMiddleware{AS: authSvc}
	router := gin.New()
	router.Use(ErrorMiddleWare())
	router.GET("/protected", am.LoginRequired(), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	tests := []struct {
		name       string
		authHeader string
		wantStatus int
	}{
		{name: "missing header", wantStatus: http.StatusUnauthorized},
		{name: "basic auth rejected", authHeader: "Basic abc", wantStatus: http.StatusUnauthorized},
		{name: "empty bearer token rejected", authHeader: "Bearer   ", wantStatus: http.StatusUnauthorized},
		{name: "invalid token rejected", authHeader: "Bearer invalid.jwt.token", wantStatus: http.StatusUnauthorized},
		{name: "valid bearer token allowed", authHeader: "Bearer " + validTok.Key, wantStatus: http.StatusOK},
		{name: "case insensitive bearer allowed", authHeader: "bearer " + validTok.Key, wantStatus: http.StatusOK},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/protected", nil)
			if tt.authHeader != "" {
				req.Header.Set("Authorization", tt.authHeader)
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)

			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d (%s)", rec.Code, tt.wantStatus, rec.Body.String())
			}
		})
	}
}

func TestGetUserID(t *testing.T) {
	gin.SetMode(gin.TestMode)

	t.Run("missing userId", func(t *testing.T) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		if _, err := GetUserID(c); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("non-int userId", func(t *testing.T) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Set(ContextUserIDKey, "42")
		if _, err := GetUserID(c); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("non-positive userId", func(t *testing.T) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Set(ContextUserIDKey, 0)
		if _, err := GetUserID(c); !errors.Is(err, apperrors.ErrUnauthorized) {
			t.Fatalf("err = %v, want %v", err, apperrors.ErrUnauthorized)
		}
	})

	t.Run("valid userId", func(t *testing.T) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Set(ContextUserIDKey, 42)
		id, err := GetUserID(c)
		if err != nil || id != 42 {
			t.Fatalf("got (%d, %v), want (42, nil)", id, err)
		}
	})
}
