package routes

import (
	"movies/middlewares"

	"github.com/gin-gonic/gin"
)

type AuthRouteHandler interface {
	Register(c *gin.Context)
	Login(c *gin.Context)
	Refresh(c *gin.Context)
	Logout(c *gin.Context)
}

// RegisterAuthRoutes attaches the authentication endpoints to the root router.
func RegisterAuthRoutes(router gin.IRoutes, authHandler AuthRouteHandler, limiters middlewares.AuthRateLimiters) {
	if limiters.Register != nil {
		router.POST("/auth/register", limiters.Register, authHandler.Register)
	} else {
		router.POST("/auth/register", authHandler.Register)
	}
	if limiters.Login != nil {
		router.POST("/auth/login", limiters.Login, authHandler.Login)
	} else {
		router.POST("/auth/login", authHandler.Login)
	}
	if limiters.Refresh != nil {
		router.POST("/auth/refresh", limiters.Refresh, authHandler.Refresh)
	} else {
		router.POST("/auth/refresh", authHandler.Refresh)
	}
	router.POST("/auth/logout", authHandler.Logout)
}
