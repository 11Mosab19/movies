package main

import (
	"context"
	"errors"
	"fmt"
	"movies/database"
	"movies/handlers"
	"movies/logging"
	"movies/middlewares"
	"movies/repositories"
	"movies/routes"
	"movies/services"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	if err := run(); err != nil {
		logging.Error("application", "startup", err)
		os.Exit(1)
	}
}

func run() error {
	if err := loadEnvironment(); err != nil {
		return err
	}

	jwtSecret, err := services.LoadJWTSecretFromEnv()
	if err != nil {
		return fmt.Errorf("initialize authentication config: %w", err)
	}

	sessionConfig, err := services.LoadSessionConfigFromEnv()
	if err != nil {
		return fmt.Errorf("initialize session config: %w", err)
	}

	cookieConfig, err := handlers.LoadCookieConfigFromEnv()
	if err != nil {
		return fmt.Errorf("initialize cookie config: %w", err)
	}

	corsConfig, err := middlewares.LoadCORSConfigFromEnv()
	if err != nil {
		return fmt.Errorf("initialize CORS config: %w", err)
	}

	rateLimitConfig, err := middlewares.LoadRateLimitConfigFromEnv()
	if err != nil {
		return fmt.Errorf("initialize rate limit config: %w", err)
	}

	serverTimeouts, err := loadServerTimeoutsFromEnv()
	if err != nil {
		return fmt.Errorf("initialize server timeout config: %w", err)
	}

	db := &database.Database{}
	if err := db.ConnectDatabase(); err != nil {
		return fmt.Errorf("connect database: %w", err)
	}
	defer func() {
		if err := db.CloseConnection(); err != nil {
			logging.Error("database", "close connection", err)
		}
	}()

	cloudinaryService, err := services.NewCloudinaryService()
	if err != nil {
		return fmt.Errorf("initialize Cloudinary: %w", err)
	}

	userRepo := &repositories.UserRepo{DB: db}
	authRepo := &repositories.AuthRepo{DB: db}
	movieRepo := &repositories.MoviesRepo{DB: db}
	actorRepo := &repositories.ActorRepo{DB: db}
	reviewRepo := &repositories.ReviewRepo{DB: db}
	watchListRepo := &repositories.WatchListRepo{DB: db}

	userService := &services.UserService{UP: userRepo}
	authService, err := services.NewAuthServiceWithConfig(userRepo, authRepo, jwtSecret, sessionConfig)
	if err != nil {
		return fmt.Errorf("initialize AuthService: %w", err)
	}
	movieService := &services.MovieService{MR: movieRepo, CS: cloudinaryService}
	actorService := &services.ActorService{AR: actorRepo, CS: cloudinaryService}
	reviewService := &services.ReviewService{RR: reviewRepo}
	watchListService := &services.WatchListService{WlR: watchListRepo}

	authHandler := &handlers.AuthHandler{
		AS:     authService,
		US:     userService,
		Cookie: cookieConfig,
	}
	userHandler := &handlers.UserHandler{US: userService}
	movieHandler := &handlers.MovieHandler{MS: movieService}
	actorHandler := &handlers.ActorHandler{AS: actorService}
	reviewHandler := &handlers.ReviewHandler{RS: reviewService}
	watchListHandler := &handlers.WatchListHandler{WlS: watchListService}
	authMiddleware := &middlewares.AuthMiddleware{AS: authService}

	router := gin.New()
	router.Use(newRedactedGinLogger(), gin.Recovery())
	if err := configureTrustedProxies(router); err != nil {
		return fmt.Errorf("configure trusted proxies: %w", err)
	}
	router.Use(middlewares.CORSMiddleware(corsConfig))
	router.Use(middlewares.ErrorMiddleWare())
	routes.RegisterRoutes(
		router,
		authMiddleware,
		authHandler,
		userHandler,
		movieHandler,
		actorHandler,
		reviewHandler,
		watchListHandler,
		middlewares.NewAuthRateLimiters(rateLimitConfig),
	)

	signalContext, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	cleanupDone := authService.StartCleanupWorker(signalContext, sessionConfig.CleanupInterval)
	defer func() {
		stop()
		<-cleanupDone
	}()

	return serve(signalContext, router, serverTimeouts)
}

type serverTimeouts struct {
	ReadHeaderTimeout time.Duration
	ReadTimeout       time.Duration
	WriteTimeout      time.Duration
	IdleTimeout       time.Duration
}

const (
	defaultReadHeaderTimeout = 5 * time.Second
	defaultReadTimeout       = 15 * time.Second
	defaultWriteTimeout      = 30 * time.Second
	defaultIdleTimeout       = 60 * time.Second
)

func loadServerTimeoutsFromEnv() (serverTimeouts, error) {
	cfg := serverTimeouts{
		ReadHeaderTimeout: defaultReadHeaderTimeout,
		ReadTimeout:       defaultReadTimeout,
		WriteTimeout:      defaultWriteTimeout,
		IdleTimeout:       defaultIdleTimeout,
	}
	specs := []struct {
		envVar string
		target *time.Duration
	}{
		{"SERVER_READ_HEADER_TIMEOUT", &cfg.ReadHeaderTimeout},
		{"SERVER_READ_TIMEOUT", &cfg.ReadTimeout},
		{"SERVER_WRITE_TIMEOUT", &cfg.WriteTimeout},
		{"SERVER_IDLE_TIMEOUT", &cfg.IdleTimeout},
	}
	for _, s := range specs {
		if raw := strings.TrimSpace(os.Getenv(s.envVar)); raw != "" {
			d, err := time.ParseDuration(raw)
			if err != nil || d <= 0 {
				return serverTimeouts{}, fmt.Errorf("invalid %s %q: must be a positive duration", s.envVar, raw)
			}
			*s.target = d
		}
	}
	return cfg, nil
}

func newRedactedGinLogger() gin.HandlerFunc {
	return gin.LoggerWithFormatter(func(param gin.LogFormatterParams) string {
		errMsg := ""
		if param.ErrorMessage != "" {
			errMsg = logging.Redact(param.ErrorMessage)
		}
		return fmt.Sprintf("[GIN] %s | %3d | %13v | %15s | %-7s %#v | %s\n",
			param.TimeStamp.Format("2006/01/02 - 15:04:05"),
			param.StatusCode,
			param.Latency,
			param.ClientIP,
			param.Method,
			param.Path,
			errMsg,
		)
	})
}

func configureTrustedProxies(router *gin.Engine) error {
	raw := strings.TrimSpace(os.Getenv("TRUSTED_PROXIES"))
	if raw == "" {
		return router.SetTrustedProxies(nil)
	}
	proxies := strings.Split(raw, ",")
	for i := range proxies {
		proxies[i] = strings.TrimSpace(proxies[i])
	}
	return router.SetTrustedProxies(proxies)
}

func loadEnvironment() error {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("load environment configuration: %w", err)
	}
	return nil
}

func serve(signalContext context.Context, router http.Handler, timeouts serverTimeouts) error {
	server := &http.Server{
		Addr:              ":8080",
		Handler:           router,
		ReadHeaderTimeout: timeouts.ReadHeaderTimeout,
		ReadTimeout:       timeouts.ReadTimeout,
		WriteTimeout:      timeouts.WriteTimeout,
		IdleTimeout:       timeouts.IdleTimeout,
	}

	//syscall.SIGTERM => req to close server
	//os.Interrupt => ctrl + c

	serverErrors := make(chan error, 1)
	go func() {
		serverErrors <- server.ListenAndServe()
	}()

	select {
	case err := <-serverErrors:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return fmt.Errorf("run HTTP server: %w", err)
	case <-signalContext.Done():
		shutdownContext, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		if err := server.Shutdown(shutdownContext); err != nil {
			return fmt.Errorf("shutdown HTTP server: %w", err)
		}
		return nil
	}
}
