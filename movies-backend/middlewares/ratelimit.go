package middlewares

import (
	"fmt"
	"math"
	"movies/apperrors"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	defaultRateLimitWindow      = time.Minute
	defaultLoginRateLimit       = 10
	defaultRegisterRateLimit    = 5
	defaultRefreshRateLimit     = 30
	defaultPasswordRateLimit    = 10
	rateLimiterCleanupThreshold = 1024
)

type RateLimitConfig struct {
	Enabled     bool
	Window      time.Duration
	LoginMax    int
	RegisterMax int
	RefreshMax  int
	PasswordMax int
}

// LoadRateLimitConfigFromEnv loads auth rate limiting configuration from environment variables.
func LoadRateLimitConfigFromEnv() (RateLimitConfig, error) {
	cfg := RateLimitConfig{
		Enabled:     true,
		Window:      defaultRateLimitWindow,
		LoginMax:    defaultLoginRateLimit,
		RegisterMax: defaultRegisterRateLimit,
		RefreshMax:  defaultRefreshRateLimit,
		PasswordMax: defaultPasswordRateLimit,
	}

	if raw := strings.TrimSpace(os.Getenv("RATE_LIMIT_ENABLED")); raw != "" {
		enabled, err := strconv.ParseBool(raw)
		if err != nil {
			return RateLimitConfig{}, fmt.Errorf("invalid RATE_LIMIT_ENABLED %q: must be boolean", raw)
		}
		cfg.Enabled = enabled
	}

	if raw := strings.TrimSpace(os.Getenv("RATE_LIMIT_WINDOW")); raw != "" {
		window, err := time.ParseDuration(raw)
		if err != nil || window <= 0 {
			return RateLimitConfig{}, fmt.Errorf("invalid RATE_LIMIT_WINDOW %q: must be a positive duration", raw)
		}
		cfg.Window = window
	}

	intSpecs := []struct {
		envVar string
		target *int
	}{
		{"RATE_LIMIT_LOGIN_MAX", &cfg.LoginMax},
		{"RATE_LIMIT_REGISTER_MAX", &cfg.RegisterMax},
		{"RATE_LIMIT_REFRESH_MAX", &cfg.RefreshMax},
		{"RATE_LIMIT_PASSWORD_MAX", &cfg.PasswordMax},
	}
	for _, spec := range intSpecs {
		if raw := strings.TrimSpace(os.Getenv(spec.envVar)); raw != "" {
			val, err := strconv.Atoi(raw)
			if err != nil || val <= 0 {
				return RateLimitConfig{}, fmt.Errorf("invalid %s %q: must be a positive integer", spec.envVar, raw)
			}
			*spec.target = val
		}
	}

	return cfg, nil
}

type tokenBucket struct {
	tokens     float64
	lastRefill time.Time
}

// RateLimiter implements a thread-safe per-key token bucket rate limiter.
type RateLimiter struct {
	mu      sync.Mutex
	enabled bool
	limit   int
	window  time.Duration
	buckets map[string]*tokenBucket
	now     func() time.Time
}

func NewRateLimiter(enabled bool, limit int, window time.Duration) *RateLimiter {
	if limit <= 0 {
		limit = 1
	}
	if window <= 0 {
		window = defaultRateLimitWindow
	}
	return &RateLimiter{
		enabled: enabled,
		limit:   limit,
		window:  window,
		buckets: make(map[string]*tokenBucket),
		now:     time.Now,
	}
}

func (rl *RateLimiter) Allow(key string) (allowed bool, remaining int, retryAfter time.Duration) {
	if rl == nil || !rl.enabled {
		return true, 0, 0
	}

	now := rl.now()
	ratePerNano := float64(rl.limit) / float64(rl.window)

	rl.mu.Lock()
	defer rl.mu.Unlock()

	if len(rl.buckets) > rateLimiterCleanupThreshold {
		staleCutoff := now.Add(-2 * rl.window)
		for k, b := range rl.buckets {
			if b.lastRefill.Before(staleCutoff) {
				delete(rl.buckets, k)
			}
		}
	}

	bucket, exists := rl.buckets[key]
	if !exists {
		bucket = &tokenBucket{
			tokens:     float64(rl.limit),
			lastRefill: now,
		}
		rl.buckets[key] = bucket
	} else {
		elapsed := now.Sub(bucket.lastRefill)
		if elapsed > 0 {
			bucket.tokens += float64(elapsed) * ratePerNano
			if bucket.tokens > float64(rl.limit) {
				bucket.tokens = float64(rl.limit)
			}
			bucket.lastRefill = now
		}
	}

	if bucket.tokens >= 1.0 {
		bucket.tokens -= 1.0
		return true, int(math.Floor(bucket.tokens)), 0
	}

	needed := 1.0 - bucket.tokens
	waitNanos := time.Duration(math.Ceil(needed / ratePerNano))
	if waitNanos < time.Second {
		waitNanos = time.Second
	}
	return false, 0, waitNanos
}

// Middleware limits requests keyed by scope and client IP (or authenticated user ID when available).
func (rl *RateLimiter) Middleware(scope string, preferUserID bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if rl == nil || !rl.enabled {
			c.Next()
			return
		}

		key := scope + ":ip:" + c.ClientIP()
		if preferUserID {
			if userID, err := GetUserID(c); err == nil {
				key = fmt.Sprintf("%s:user:%d", scope, userID)
			}
		}

		allowed, remaining, retryAfter := rl.Allow(key)
		c.Header("X-RateLimit-Limit", strconv.Itoa(rl.limit))
		c.Header("X-RateLimit-Remaining", strconv.Itoa(remaining))

		if !allowed {
			retrySeconds := int(math.Ceil(retryAfter.Seconds()))
			if retrySeconds < 1 {
				retrySeconds = 1
			}
			c.Header("Retry-After", strconv.Itoa(retrySeconds))
			c.Error(apperrors.ErrTooManyRequests)
			c.Abort()
			return
		}

		c.Next()
	}
}

type AuthRateLimiters struct {
	Login    gin.HandlerFunc
	Register gin.HandlerFunc
	Refresh  gin.HandlerFunc
	Password gin.HandlerFunc
}

func NewAuthRateLimiters(cfg RateLimitConfig) AuthRateLimiters {
	return AuthRateLimiters{
		Login:    NewRateLimiter(cfg.Enabled, cfg.LoginMax, cfg.Window).Middleware("auth_login", false),
		Register: NewRateLimiter(cfg.Enabled, cfg.RegisterMax, cfg.Window).Middleware("auth_register", false),
		Refresh:  NewRateLimiter(cfg.Enabled, cfg.RefreshMax, cfg.Window).Middleware("auth_refresh", false),
		Password: NewRateLimiter(cfg.Enabled, cfg.PasswordMax, cfg.Window).Middleware("auth_password", true),
	}
}
