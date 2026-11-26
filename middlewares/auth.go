package middlewares

import (
	"movies/apperrors"
	"movies/models"
	"strings"

	"github.com/gin-gonic/gin"
)

const (
	ContextUserIDKey = "userId"
	ContextRoleKey   = "Role"
)

type TokenVerifier interface {
	VerifyToken(tokenString string) (*models.Claims, error)
}

type AuthMiddleware struct {
	AS TokenVerifier
}

// GetUserID extracts and validates the authenticated user's ID from Gin context.
func GetUserID(c *gin.Context) (int, error) {
	rawUserID, exists := c.Get(ContextUserIDKey)
	if !exists {
		return 0, apperrors.ErrUnauthorized
	}

	userID, ok := rawUserID.(int)
	if !ok || userID <= 0 {
		return 0, apperrors.ErrUnauthorized
	}

	return userID, nil
}

func (AM *AuthMiddleware) LoginRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		if AM == nil || AM.AS == nil {
			c.Error(apperrors.ErrUnauthorized)
			c.Abort()
			return
		}

		header := strings.TrimSpace(c.GetHeader("Authorization"))
		if header == "" {
			c.Error(apperrors.ErrUnauthorized)
			c.Abort()
			return
		}

		scheme, tokenString, found := strings.Cut(header, " ")
		if !found || !strings.EqualFold(scheme, "Bearer") {
			c.Error(apperrors.ErrUnsupportedAuthenticationMethod)
			c.Abort()
			return
		}

		tokenString = strings.TrimSpace(tokenString)
		if tokenString == "" {
			c.Error(apperrors.ErrUnauthorized)
			c.Abort()
			return
		}

		claims, err := AM.AS.VerifyToken(tokenString)
		if err != nil {
			c.Error(err)
			c.Abort()
			return
		}

		c.Set(ContextUserIDKey, claims.UserId)
		c.Set(ContextRoleKey, claims.Role)
		c.Next()
	}
}

func (AM *AuthMiddleware) RequireRole(requiredRole string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleValue, exists := c.Get(ContextRoleKey)
		if !exists {
			c.Error(apperrors.ErrUnauthorized)
			c.Abort()
			return
		}

		role, ok := roleValue.(string)
		if !ok || role == "" {
			c.Error(apperrors.ErrUnauthorized)
			c.Abort()
			return
		}

		if role != requiredRole {
			c.Error(apperrors.ErrForbidden)
			c.Abort()
			return
		}

		c.Next()
	}
}
