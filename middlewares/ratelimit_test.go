package middlewares

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestLoadRateLimitConfigFromEnv(t *testing.T) {
	t.Setenv("RATE_LIMIT_ENABLED", "true")
	t.Setenv("RATE_LIMIT_WINDOW", "2m")
	t.Setenv("RATE_LIMIT_LOGIN_MAX", "12")
	t.Setenv("RATE_LIMIT_REGISTER_MAX", "6")
	t.Setenv("RATE_LIMIT_REFRESH_MAX", "40")
	t.Setenv("RATE_LIMIT_PASSWORD_MAX", "8")

	cfg, err := LoadRateLimitConfigFromEnv()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !cfg.Enabled || cfg.Window != 2*time.Minute || cfg.LoginMax != 12 || cfg.RegisterMax != 6 || cfg.RefreshMax != 40 || cfg.PasswordMax != 8 {
		t.Fatalf("unexpected config: %+v", cfg)
	}

	t.Setenv("RATE_LIMIT_LOGIN_MAX", "0")
	if _, err := LoadRateLimitConfigFromEnv(); err == nil {
		t.Fatalf("expected error for non-positive limit")
	}
}

func TestRateLimiterMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)

	t.Run("returns 429 after limit exceeded and refills after window", func(t *testing.T) {
		currentTime := time.Date(2026, 11, 26, 12, 0, 0, 0, time.UTC)
		rl := NewRateLimiter(true, 2, time.Minute)
		rl.now = func() time.Time { return currentTime }

		router := gin.New()
		router.Use(ErrorMiddleWare())
		router.POST("/auth/login", rl.Middleware("auth_login", false), func(c *gin.Context) {
			c.Status(http.StatusOK)
		})

		for i := 0; i < 2; i++ {
			req := httptest.NewRequest(http.MethodPost, "/auth/login", nil)
			req.RemoteAddr = "203.0.113.10:1234"
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != http.StatusOK {
				t.Fatalf("request %d status = %d, want 200", i+1, rec.Code)
			}
		}

		// 3rd request from same IP -> 429
		req := httptest.NewRequest(http.MethodPost, "/auth/login", nil)
		req.RemoteAddr = "203.0.113.10:1234"
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusTooManyRequests {
			t.Fatalf("status = %d, want 429", rec.Code)
		}
		if rec.Header().Get("Retry-After") == "" {
			t.Fatalf("expected Retry-After header on 429")
		}

		// Different IP is unaffected (does not block legitimate users)
		otherReq := httptest.NewRequest(http.MethodPost, "/auth/login", nil)
		otherReq.RemoteAddr = "203.0.113.11:1234"
		otherRec := httptest.NewRecorder()
		router.ServeHTTP(otherRec, otherReq)
		if otherRec.Code != http.StatusOK {
			t.Fatalf("different IP status = %d, want 200", otherRec.Code)
		}

		// After window passes, first IP recovers
		currentTime = currentTime.Add(time.Minute)
		retryReq := httptest.NewRequest(http.MethodPost, "/auth/login", nil)
		retryReq.RemoteAddr = "203.0.113.10:1234"
		retryRec := httptest.NewRecorder()
		router.ServeHTTP(retryRec, retryReq)
		if retryRec.Code != http.StatusOK {
			t.Fatalf("refilled request status = %d, want 200", retryRec.Code)
		}
	})

	t.Run("preferUserID isolates authenticated users sharing same IP", func(t *testing.T) {
		rl := NewRateLimiter(true, 1, time.Minute)

		router := gin.New()
		router.Use(ErrorMiddleWare())
		router.PATCH("/users/me", func(c *gin.Context) {
			if c.GetHeader("X-Test-User") == "2" {
				c.Set("userId", 2)
			} else {
				c.Set("userId", 1)
			}
			c.Next()
		}, rl.Middleware("auth_password", true), func(c *gin.Context) {
			c.Status(http.StatusNoContent)
		})

		req1 := httptest.NewRequest(http.MethodPatch, "/users/me", nil)
		req1.RemoteAddr = "198.51.100.5:5000"
		req1.Header.Set("X-Test-User", "1")
		rec1 := httptest.NewRecorder()
		router.ServeHTTP(rec1, req1)
		if rec1.Code != http.StatusNoContent {
			t.Fatalf("user 1 first status = %d, want 204", rec1.Code)
		}

		req1b := httptest.NewRequest(http.MethodPatch, "/users/me", nil)
		req1b.RemoteAddr = "198.51.100.5:5000"
		req1b.Header.Set("X-Test-User", "1")
		rec1b := httptest.NewRecorder()
		router.ServeHTTP(rec1b, req1b)
		if rec1b.Code != http.StatusTooManyRequests {
			t.Fatalf("user 1 second status = %d, want 429", rec1b.Code)
		}

		// User 2 behind same NAT is NOT blocked
		req2 := httptest.NewRequest(http.MethodPatch, "/users/me", nil)
		req2.RemoteAddr = "198.51.100.5:5000"
		req2.Header.Set("X-Test-User", "2")
		rec2 := httptest.NewRecorder()
		router.ServeHTTP(rec2, req2)
		if rec2.Code != http.StatusNoContent {
			t.Fatalf("user 2 status = %d, want 204", rec2.Code)
		}
	})
}
