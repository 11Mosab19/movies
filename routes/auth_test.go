package routes

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"movies/handlers"
	"movies/middlewares"

	"github.com/gin-gonic/gin"
)

func TestAuthRateLimitsWiredOnEndpoints(t *testing.T) {
	gin.SetMode(gin.TestMode)

	limiters := middlewares.NewAuthRateLimiters(middlewares.RateLimitConfig{
		Enabled:     true,
		Window:      time.Minute,
		LoginMax:    1,
		RegisterMax: 1,
		RefreshMax:  1,
		PasswordMax: 1,
	})

	router := gin.New()
	router.Use(middlewares.ErrorMiddleWare())
	RegisterAuthRoutes(router, &handlers.AuthHandler{}, limiters)

	for _, path := range []string{"/auth/login", "/auth/register", "/auth/refresh"} {
		// First call passes rate limit (fails downstream validation/cookie with 400 or 401, not 429)
		req1 := httptest.NewRequest(http.MethodPost, path, nil)
		req1.RemoteAddr = "203.0.113.50:1111"
		rec1 := httptest.NewRecorder()
		router.ServeHTTP(rec1, req1)
		if rec1.Code == http.StatusTooManyRequests {
			t.Fatalf("%s first request unexpectedly rate-limited", path)
		}

		// Second call exceeds limit -> 429
		req2 := httptest.NewRequest(http.MethodPost, path, nil)
		req2.RemoteAddr = "203.0.113.50:1111"
		rec2 := httptest.NewRecorder()
		router.ServeHTTP(rec2, req2)
		if rec2.Code != http.StatusTooManyRequests {
			t.Fatalf("%s second request status = %d, want 429", path, rec2.Code)
		}
	}
}
