package main

import (
	"movies/handlers"
	"movies/middlewares"
	"movies/repositories"
	"movies/routes"
	"movies/services"
	"testing"
	"time"
)

// Compile-time checks guaranteeing all concrete implementations satisfy their layer interfaces.
var (
	_ services.AuthRepository       = (*repositories.AuthRepo)(nil)
	_ services.UserLookupRepository = (*repositories.UserRepo)(nil)
	_ services.UserRepository       = (*repositories.UserRepo)(nil)
	_ services.MovieRepository      = (*repositories.MoviesRepo)(nil)
	_ services.ActorRepository      = (*repositories.ActorRepo)(nil)
	_ services.ReviewRepository     = (*repositories.ReviewRepo)(nil)
	_ services.WatchListRepository  = (*repositories.WatchListRepo)(nil)
	_ services.ImageStorage         = (*services.CloudinaryService)(nil)

	_ middlewares.TokenVerifier = (*services.AuthService)(nil)

	_ handlers.AuthServiceInterface      = (*services.AuthService)(nil)
	_ handlers.AuthUserServiceInterface  = (*services.UserService)(nil)
	_ handlers.UserServiceInterface      = (*services.UserService)(nil)
	_ handlers.MovieServiceInterface     = (*services.MovieService)(nil)
	_ handlers.ActorServiceInterface     = (*services.ActorService)(nil)
	_ handlers.ReviewServiceInterface    = (*services.ReviewService)(nil)
	_ handlers.WatchListServiceInterface = (*services.WatchListService)(nil)

	_ routes.AuthRouteMiddleware   = (*middlewares.AuthMiddleware)(nil)
	_ routes.AuthRouteHandler      = (*handlers.AuthHandler)(nil)
	_ routes.UserRouteHandler      = (*handlers.UserHandler)(nil)
	_ routes.MovieRouteHandler     = (*handlers.MovieHandler)(nil)
	_ routes.ActorRouteHandler     = (*handlers.ActorHandler)(nil)
	_ routes.ReviewRouteHandler    = (*handlers.ReviewHandler)(nil)
	_ routes.WatchListRouteHandler = (*handlers.WatchListHandler)(nil)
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
