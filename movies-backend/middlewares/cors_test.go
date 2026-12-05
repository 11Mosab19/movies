package middlewares

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestParseCORSOriginsRejectsWildcard(t *testing.T) {
	if _, err := ParseCORSOrigins("*"); err == nil {
		t.Fatalf("expected error for wildcard origin '*'")
	}
	if _, err := ParseCORSOrigins("https://app.example.com, *"); err == nil {
		t.Fatalf("expected error when wildcard '*' is included")
	}
	if _, err := ParseCORSOrigins("https://app.example.com/path"); err == nil {
		t.Fatalf("expected error for origin containing path")
	}
}

func TestCORSMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)

	cfg, err := ParseCORSOrigins("https://app.example.com, http://localhost:3000")
	if err != nil {
		t.Fatalf("ParseCORSOrigins failed: %v", err)
	}

	router := gin.New()
	router.Use(CORSMiddleware(cfg))
	router.POST("/auth/login", func(c *gin.Context) {
		c.Header("X-Access-Token", "jwt-value")
		c.Status(http.StatusOK)
	})

	t.Run("preflight allowed origin", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodOptions, "/auth/login", nil)
		req.Header.Set("Origin", "https://app.example.com")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://app.example.com" {
			t.Fatalf("Allow-Origin = %q, want exact origin", got)
		}
		if got := rec.Header().Get("Access-Control-Allow-Credentials"); got != "true" {
			t.Fatalf("Allow-Credentials = %q, want true", got)
		}
		if got := rec.Header().Get("Access-Control-Expose-Headers"); got != "X-Access-Token" {
			t.Fatalf("Expose-Headers = %q, want X-Access-Token", got)
		}
	})

	t.Run("preflight disallowed origin", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodOptions, "/auth/login", nil)
		req.Header.Set("Origin", "https://evil.example.com")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusForbidden {
			t.Fatalf("status = %d, want 403", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Fatalf("disallowed origin got Allow-Origin = %q", got)
		}
	})
}
