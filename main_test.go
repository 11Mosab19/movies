package main

import (
	"testing"
	"time"
)

func TestLoadServerTimeoutsFromEnv(t *testing.T) {
	t.Run("defaults", func(t *testing.T) {
		cfg, err := loadServerTimeoutsFromEnv()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.ReadHeaderTimeout != 5*time.Second || cfg.ReadTimeout != 15*time.Second || cfg.WriteTimeout != 30*time.Second || cfg.IdleTimeout != 60*time.Second {
			t.Fatalf("unexpected default timeouts: %+v", cfg)
		}
	})

	t.Run("custom values", func(t *testing.T) {
		t.Setenv("SERVER_READ_HEADER_TIMEOUT", "3s")
		t.Setenv("SERVER_READ_TIMEOUT", "10s")
		t.Setenv("SERVER_WRITE_TIMEOUT", "20s")
		t.Setenv("SERVER_IDLE_TIMEOUT", "90s")

		cfg, err := loadServerTimeoutsFromEnv()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if cfg.ReadHeaderTimeout != 3*time.Second || cfg.ReadTimeout != 10*time.Second || cfg.WriteTimeout != 20*time.Second || cfg.IdleTimeout != 90*time.Second {
			t.Fatalf("unexpected custom timeouts: %+v", cfg)
		}
	})

	t.Run("rejects invalid duration", func(t *testing.T) {
		t.Setenv("SERVER_READ_TIMEOUT", "0s")
		if _, err := loadServerTimeoutsFromEnv(); err == nil {
			t.Fatalf("expected error for zero timeout")
		}
	})
}
