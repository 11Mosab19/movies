package middlewares

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

type CORSConfig struct {
	allowedOrigins map[string]struct{}
}

// LoadCORSConfigFromEnv parses CORS_ALLOWED_ORIGINS into an exact-origin allowlist.
// Wildcard origins are rejected because credentialed CORS must never use "*".
func LoadCORSConfigFromEnv() (CORSConfig, error) {
	return ParseCORSOrigins(os.Getenv("CORS_ALLOWED_ORIGINS"))
}

// ParseCORSOrigins validates a comma-separated list of exact HTTP/HTTPS origins.
func ParseCORSOrigins(raw string) (CORSConfig, error) {
	allowed := make(map[string]struct{})
	for _, entry := range strings.Split(raw, ",") {
		origin := strings.TrimSpace(entry)
		if origin == "" {
			continue
		}
		if origin == "*" {
			return CORSConfig{}, errors.New("CORS_ALLOWED_ORIGINS must not contain wildcard '*' when credentials are enabled")
		}
		parsed, err := url.Parse(origin)
		if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" || parsed.Path != "" || parsed.RawQuery != "" || parsed.Fragment != "" {
			return CORSConfig{}, fmt.Errorf("invalid CORS origin %q: must be an exact scheme://host[:port] origin", origin)
		}
		allowed[origin] = struct{}{}
	}
	return CORSConfig{allowedOrigins: allowed}, nil
}

func (cfg CORSConfig) IsAllowed(origin string) bool {
	if origin == "" {
		return false
	}
	_, ok := cfg.allowedOrigins[origin]
	return ok
}

// CORSMiddleware enforces exact-origin credentialed CORS and exposes X-Access-Token.
func CORSMiddleware(cfg CORSConfig) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Vary", "Origin")

		origin := c.GetHeader("Origin")
		if origin != "" {
			if cfg.IsAllowed(origin) {
				c.Header("Access-Control-Allow-Origin", origin)
				c.Header("Access-Control-Allow-Credentials", "true")
				c.Header("Access-Control-Expose-Headers", "X-Access-Token")
				c.Header("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept")
				c.Header("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
				c.Header("Access-Control-Max-Age", "43200")

				if c.Request.Method == http.MethodOptions {
					c.AbortWithStatus(http.StatusNoContent)
					return
				}
			} else if c.Request.Method == http.MethodOptions {
				c.AbortWithStatus(http.StatusForbidden)
				return
			}
		}

		c.Next()
	}
}
