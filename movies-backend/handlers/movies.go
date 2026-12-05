package handlers

import (
	"context"
	"io"
	"movies/apperrors"
	"movies/dto"
	"movies/services"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

type MovieServiceInterface interface {
	AddMovie(ctx context.Context, movieData dto.MovieReq, image io.Reader) error
	GetMovieById(ctx context.Context, movieID int) (dto.MovieDetailsResponse, error)
	GetMovieByTitle(ctx context.Context, title string) ([]dto.MovieSummaryResponse, error)
	GetMoviesByCategory(ctx context.Context, category string) ([]dto.MovieSummaryResponse, error)
	GetMoviesByProducerName(ctx context.Context, producerName string) ([]dto.MovieSummaryResponse, error)
	GetTopRatedMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error)
	GetUpcomingMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error)
	GetHome(ctx context.Context) (dto.HomeResponse, error)
	ListMovies(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error)
	UpdateMovie(ctx context.Context, movieID int, movieUpdateData dto.UpdateMovieReq, image io.Reader) error
	DeleteMovie(ctx context.Context, movieID int) error
	AddActorToMovie(ctx context.Context, movieID int, req dto.AddMovieActorReq) error
	UpdateMovieActor(ctx context.Context, movieID int, actorID int, req dto.UpdateMovieActorReq) error
	RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error
}

type MovieHandler struct {
	MS MovieServiceInterface
}

func (MH *MovieHandler) AddMovie(c *gin.Context) {
	ctx := c.Request.Context()

	var movieData dto.MovieReq

	if err := c.ShouldBind(&movieData); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	image, err := movieData.Image.Open()
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	defer image.Close()

	if err := MH.MS.AddMovie(ctx, movieData, image); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusCreated)

}

func (MH *MovieHandler) GetMovieById(c *gin.Context) {
	ctx := c.Request.Context()

	movieID := c.Param("id")

	movieId, err := strconv.Atoi(movieID)
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	movieData, err := MH.MS.GetMovieById(ctx, movieId)

	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movieData)
}

func (MH *MovieHandler) GetMovieByTitle(c *gin.Context) {
	ctx := c.Request.Context()

	title := c.Param("title")

	movies, err := MH.MS.GetMovieByTitle(ctx, title)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

func (MH *MovieHandler) GetMoviesByCategory(c *gin.Context) {
	ctx := c.Request.Context()

	category := c.Param("category")

	movies, err := MH.MS.GetMoviesByCategory(ctx, category)

	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

func (MH *MovieHandler) GetMoviesByProducerName(c *gin.Context) {
	ctx := c.Request.Context()

	producerName := c.Param("producer_name")

	movies, err := MH.MS.GetMoviesByProducerName(ctx, producerName)

	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

func (MH *MovieHandler) GetTopRatedMovies(c *gin.Context) {
	ctx := c.Request.Context()

	movies, err := MH.MS.GetTopRatedMovies(ctx)

	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

func (MH *MovieHandler) GetUpcomingMovies(c *gin.Context) {
	ctx := c.Request.Context()

	movies, err := MH.MS.GetUpcomingMovies(ctx)

	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, movies)
}

func (MH *MovieHandler) GetHome(c *gin.Context) {
	ctx := c.Request.Context()

	homeData, err := MH.MS.GetHome(ctx)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, homeData)
}

func (MH *MovieHandler) GetMovies(c *gin.Context) {
	ctx := c.Request.Context()

	page := 1
	if rawPage := strings.TrimSpace(c.Query("page")); rawPage != "" {
		parsedPage, err := strconv.Atoi(rawPage)
		if err != nil || parsedPage <= 0 {
			c.Error(apperrors.ErrBadRequestData)
			c.Abort()
			return
		}
		page = parsedPage
	}

	limit := services.DefaultMoviesPageLimit
	if rawLimit := strings.TrimSpace(c.Query("limit")); rawLimit != "" {
		parsedLimit, err := strconv.Atoi(rawLimit)
		if err != nil || parsedLimit <= 0 {
			c.Error(apperrors.ErrBadRequestData)
			c.Abort()
			return
		}
		limit = parsedLimit
	}

	response, err := MH.MS.ListMovies(ctx, dto.MovieListQuery{
		Search:   c.Query("search"),
		Category: c.Query("category"),
		Page:     page,
		Limit:    limit,
	})
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.JSON(http.StatusOK, response)
}

func (MH *MovieHandler) UpdateMovie(c *gin.Context) {
	ctx := c.Request.Context()

	MovieId := c.Param("id")

	movieId, err := strconv.Atoi(MovieId)

	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	var updateMovieData dto.UpdateMovieReq

	if err := c.ShouldBind(&updateMovieData); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	var image io.Reader
	if updateMovieData.Image != nil {
		file, err := updateMovieData.Image.Open()
		if err != nil {
			c.Error(err)
			c.Abort()
			return
		}
		defer file.Close()
		image = file
	}

	err = MH.MS.UpdateMovie(ctx, movieId, updateMovieData, image)
	if err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusNoContent)
}

func (MH *MovieHandler) DeleteMovie(c *gin.Context) {
	ctx := c.Request.Context()

	MovieId := c.Param("id")

	movieId, err := strconv.Atoi(MovieId)

	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	if err = MH.MS.DeleteMovie(ctx, movieId); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusNoContent)
}

func (MH *MovieHandler) AddActorToMovie(c *gin.Context) {
	ctx := c.Request.Context()

	movieId, err := strconv.Atoi(c.Param("id"))
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	var req dto.AddMovieActorReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	if err := MH.MS.AddActorToMovie(ctx, movieId, req); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusCreated)
}

func (MH *MovieHandler) UpdateMovieActor(c *gin.Context) {
	ctx := c.Request.Context()

	movieId, err := strconv.Atoi(c.Param("id"))
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	actorId, err := strconv.Atoi(c.Param("actor_id"))
	if err != nil || actorId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	var req dto.UpdateMovieActorReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	if err := MH.MS.UpdateMovieActor(ctx, movieId, actorId, req); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusNoContent)
}

func (MH *MovieHandler) RemoveActorFromMovie(c *gin.Context) {
	ctx := c.Request.Context()

	movieId, err := strconv.Atoi(c.Param("id"))
	if err != nil || movieId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	actorId, err := strconv.Atoi(c.Param("actor_id"))
	if err != nil || actorId <= 0 {
		c.Error(apperrors.ErrBadRequestData)
		c.Abort()
		return
	}

	if err := MH.MS.RemoveActorFromMovie(ctx, movieId, actorId); err != nil {
		c.Error(err)
		c.Abort()
		return
	}

	c.Status(http.StatusNoContent)
}
