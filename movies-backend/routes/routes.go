package routes

import (
	"movies/middlewares"

	"github.com/gin-gonic/gin"
)

type AuthRouteMiddleware interface {
	LoginRequired() gin.HandlerFunc
	RequireRole(requiredRole string) gin.HandlerFunc
}

type UserRouteHandler interface {
	GetUserById(c *gin.Context)
	GetUserProfile(c *gin.Context)
	UpdateUser(c *gin.Context)
	DeleteUser(c *gin.Context)
}

type MovieRouteHandler interface {
	GetHome(c *gin.Context)
	GetMovies(c *gin.Context)
	GetMovieByTitle(c *gin.Context)
	GetMoviesByCategory(c *gin.Context)
	GetMoviesByProducerName(c *gin.Context)
	GetTopRatedMovies(c *gin.Context)
	GetUpcomingMovies(c *gin.Context)
	GetMovieById(c *gin.Context)
	AddMovie(c *gin.Context)
	UpdateMovie(c *gin.Context)
	DeleteMovie(c *gin.Context)
	AddActorToMovie(c *gin.Context)
	UpdateMovieActor(c *gin.Context)
	RemoveActorFromMovie(c *gin.Context)
}

type ActorRouteHandler interface {
	GetActorBySearch(c *gin.Context)
	GetActorById(c *gin.Context)
	AddActor(c *gin.Context)
	UpdateActor(c *gin.Context)
	DeleteActor(c *gin.Context)
}

type ReviewRouteHandler interface {
	GetMovieReviews(c *gin.Context)
	GetReviewWithId(c *gin.Context)
	GetUserReviews(c *gin.Context)
	CreateReview(c *gin.Context)
	UpdateReview(c *gin.Context)
	DeleteReview(c *gin.Context)
}

type WatchListRouteHandler interface {
	GetUserWatchList(c *gin.Context)
	AddMovieToWL(c *gin.Context)
	SetWatchListStatus(c *gin.Context)
	RemoveMovieFromWL(c *gin.Context)
}

func RegisterRoutes(
	router *gin.Engine,
	authMiddleware AuthRouteMiddleware,
	authHandler AuthRouteHandler,
	userHandler UserRouteHandler,
	movieHandler MovieRouteHandler,
	actorHandler ActorRouteHandler,
	reviewHandler ReviewRouteHandler,
	watchListHandler WatchListRouteHandler,
	authRateLimiters middlewares.AuthRateLimiters,
) {
	RegisterAuthRoutes(router, authHandler, authRateLimiters)

	registerPublicRoutes(router, userHandler, movieHandler, actorHandler, reviewHandler)

	userRoutes := router.Group("")
	userRoutes.Use(authMiddleware.LoginRequired())
	registerUserRoutes(userRoutes, userHandler, reviewHandler, watchListHandler, authRateLimiters.Password)

	adminRoutes := router.Group("")
	adminRoutes.Use(authMiddleware.LoginRequired(), authMiddleware.RequireRole("admin"))
	registerAdminRoutes(adminRoutes, movieHandler, actorHandler)
}

func registerPublicRoutes(
	router gin.IRoutes,
	userHandler UserRouteHandler,
	movieHandler MovieRouteHandler,
	actorHandler ActorRouteHandler,
	reviewHandler ReviewRouteHandler,
) {
	router.GET("/home", movieHandler.GetHome)

	router.GET("/users/:id", userHandler.GetUserById)

	router.GET("/movies", movieHandler.GetMovies)
	router.GET("/movies/search/:title", movieHandler.GetMovieByTitle)
	router.GET("/movies/category/:category", movieHandler.GetMoviesByCategory)
	router.GET("/movies/producer/:producer_name", movieHandler.GetMoviesByProducerName)
	router.GET("/movies/top-rated", movieHandler.GetTopRatedMovies)
	router.GET("/movies/upcoming", movieHandler.GetUpcomingMovies)
	router.GET("/movies/:id", movieHandler.GetMovieById)

	router.GET("/actors", actorHandler.GetActorBySearch)
	router.GET("/actors/:id", actorHandler.GetActorById)

	router.GET("/movies/:id/reviews", reviewHandler.GetMovieReviews)
	router.GET("/reviews/:id", reviewHandler.GetReviewWithId)
	router.GET("/users/:id/reviews", reviewHandler.GetUserReviews)
}

func registerUserRoutes(
	router gin.IRoutes,
	userHandler UserRouteHandler,
	reviewHandler ReviewRouteHandler,
	watchListHandler WatchListRouteHandler,
	passwordRateLimit gin.HandlerFunc,
) {
	router.GET("/users/me", userHandler.GetUserProfile)
	if passwordRateLimit != nil {
		router.PATCH("/users/me", passwordRateLimit, userHandler.UpdateUser)
		router.DELETE("/users/me", passwordRateLimit, userHandler.DeleteUser)
	} else {
		router.PATCH("/users/me", userHandler.UpdateUser)
		router.DELETE("/users/me", userHandler.DeleteUser)
	}

	router.POST("/movies/:id/reviews", reviewHandler.CreateReview)
	router.PATCH("/reviews/:id", reviewHandler.UpdateReview)
	router.DELETE("/reviews/:id", reviewHandler.DeleteReview)

	router.GET("/users/me/watchlist", watchListHandler.GetUserWatchList)
	router.POST("/movies/:id/watchlist", watchListHandler.AddMovieToWL)
	router.PATCH("/movies/:id/watchlist", watchListHandler.SetWatchListStatus)
	router.DELETE("/movies/:id/watchlist", watchListHandler.RemoveMovieFromWL)
}

func registerAdminRoutes(router gin.IRoutes, movieHandler MovieRouteHandler, actorHandler ActorRouteHandler) {
	router.POST("/movies", movieHandler.AddMovie)
	router.PATCH("/movies/:id", movieHandler.UpdateMovie)
	router.DELETE("/movies/:id", movieHandler.DeleteMovie)
	router.POST("/movies/:id/actors", movieHandler.AddActorToMovie)
	router.PATCH("/movies/:id/actors/:actor_id", movieHandler.UpdateMovieActor)
	router.DELETE("/movies/:id/actors/:actor_id", movieHandler.RemoveActorFromMovie)

	router.POST("/actors", actorHandler.AddActor)
	router.PATCH("/actors/:id", actorHandler.UpdateActor)
	router.DELETE("/actors/:id", actorHandler.DeleteActor)
}
