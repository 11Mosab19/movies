package handlers

import (
	"context"
	"movies/apperrors"
	"movies/dto"
	"movies/middlewares"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type WatchListServiceInterface interface {
	AddMovieToWatchList(ctx context.Context, movieID int, userID int) error
	GetWatchListMovies(ctx context.Context, userID int) ([]dto.WatchListMovieResponse, error)
	RemoveMovieFromWatchList(ctx context.Context, userID int, movieID int) error
	SetWatchListStatus(ctx context.Context, userID int, movieID int, status string) error
}

type WatchListHandler struct {
	WlS WatchListServiceInterface
}

// route => movie/:id/watchlist
func (WlH *WatchListHandler) AddMovieToWL(c *gin.Context) {
	ctx := c.Request.Context()

	movieID := c.Param("id")

	movieId, err := strconv.Atoi(movieID)
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	userID, err := middlewares.GetUserID(c)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	if err := WlH.WlS.AddMovieToWatchList(ctx, movieId, userID); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusCreated)
}

// user/me/watchlist
func (WlH *WatchListHandler) GetUserWatchList(c *gin.Context) {
	ctx := c.Request.Context()

	userID, err := middlewares.GetUserID(c)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	movies, err := WlH.WlS.GetWatchListMovies(ctx, userID)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

// DELETE/movie/:id/watchlist
func (WlH *WatchListHandler) RemoveMovieFromWL(c *gin.Context) {
	ctx := c.Request.Context()

	movieID := c.Param("id")

	movieId, err := strconv.Atoi(movieID)
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	userID, err := middlewares.GetUserID(c)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	if err := WlH.WlS.RemoveMovieFromWatchList(ctx, userID, movieId); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusNoContent)
}

func (WlH *WatchListHandler) SetWatchListStatus(c *gin.Context) {
	ctx := c.Request.Context()

	movieID := c.Param("id")

	movieId, err := strconv.Atoi(movieID)
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	userID, err := middlewares.GetUserID(c)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	var updateData dto.UpdateWLStatus

	if err := c.ShouldBindJSON(&updateData); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	status := updateData.Status

	err = WlH.WlS.SetWatchListStatus(ctx, userID, movieId, status)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusOK)

}
