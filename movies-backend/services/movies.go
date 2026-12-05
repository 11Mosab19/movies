package services

import (
	"context"
	"errors"
	"fmt"
	"io"
	"movies/apperrors"
	"movies/dto"
	"movies/models"
	"movies/util"
	"slices"
	"strings"
)

const (
	HomeSectionLimit       = 10
	DefaultMoviesPageLimit = 10
	MaxMoviesPageLimit     = 50
)

var MovieCategories = []string{"Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "History", "Horror", "Music", "Mystery", "Romance", "Sci-Fi", "Thriller", "War", "Western"}

type MovieRepository interface {
	AddMovie(ctx context.Context, movie models.Movie) error
	DeleteMovie(ctx context.Context, movieID int) error
	GetMovieByTitle(ctx context.Context, title string) ([]models.Movie, error)
	GetAllMoviesByRating(ctx context.Context) ([]models.Movie, error)
	GetMovieById(ctx context.Context, movieID int) (models.MovieWithActors, error)
	GetMoviesByProducerName(ctx context.Context, producerName string) ([]models.Movie, error)
	GetMoviesByCategory(ctx context.Context, category string) ([]models.Movie, error)
	GetUpcomingMoviesLimited(ctx context.Context) ([]models.Movie, error)
	GetAllUpcomingMovies(ctx context.Context) ([]models.Movie, error)
	GetTopRatedMovies(ctx context.Context) ([]models.Movie, error)
	GetPopularMovies(ctx context.Context, limit int) ([]models.PopularMovie, error)
	SearchMovies(ctx context.Context, search string, category string, limit int, offset int) ([]models.Movie, int, error)
	GetMoviesByIds(ctx context.Context, ids []int) ([]models.Movie, error)
	UpdateMovie(ctx context.Context, id int, fields map[string]interface{}) error
	AddActorToMovie(ctx context.Context, movieActor models.MovieActor) error
	UpdateMovieActor(ctx context.Context, movieID int, actorID int, data models.UpdateMovieActorData) error
	RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error
}

type MovieService struct {
	MR MovieRepository
	CS ImageStorage
}

func (MS *MovieService) AddMovie(ctx context.Context, MovieData dto.MovieReq, image io.Reader) error {

	if !slices.Contains(MovieCategories, MovieData.Category) {
		return apperrors.ErrInvalidCategoryInput
	}

	if MovieData.ImdbRating != nil && (*MovieData.ImdbRating < 0 || *MovieData.ImdbRating > 10) {
		return apperrors.ErrInvalidRatingInput
	}
	if MS.CS == nil {
		return errors.New("Cloudinary service is not initialized")
	}

	uploadedImage, err := MS.CS.UploadImage(ctx, image, "Movies")

	if err != nil {
		return fmt.Errorf("upload movie poster: %w", err)
	}

	PosterUrl := uploadedImage.URL
	PosterPublicID := uploadedImage.PublicID

	Movie := models.Movie{
		Title:          MovieData.Title,
		PosterUrl:      PosterUrl,
		PosterPublicID: PosterPublicID,
		ReleaseDate:    &MovieData.ReleaseDate,
		ImdbRating:     MovieData.ImdbRating,
		StoryLine:      MovieData.StoryLine,
		Status:         MovieData.Status,
		Category:       MovieData.Category,
		ProducerName:   MovieData.ProducerName,
	}

	err = MS.MR.AddMovie(ctx, Movie)

	if err != nil {
		deleteErr := MS.CS.DeleteImage(ctx, PosterPublicID)
		if deleteErr != nil {
			return errors.Join(
				fmt.Errorf("create movie: %w", err),
				fmt.Errorf("cleanup movie poster: %w", deleteErr),
			)
		}
		return fmt.Errorf("create movie: %w", err)
	}

	return nil
}

func (MS *MovieService) GetMovieById(ctx context.Context, movieId int) (dto.MovieDetailsResponse, error) {
	MovieWithActorsData, err := MS.MR.GetMovieById(ctx, movieId)
	if err != nil {
		return dto.MovieDetailsResponse{}, err
	}
	var MovieData dto.MovieDetailsResponse
	MovieData.ImdbRating = MovieWithActorsData.Movie.ImdbRating
	MovieData.PosterUrl = MovieWithActorsData.Movie.PosterUrl
	MovieData.ProducerName = MovieWithActorsData.Movie.ProducerName
	MovieData.Title = MovieWithActorsData.Movie.Title
	MovieData.Id = MovieWithActorsData.Movie.Id
	MovieData.Category = MovieWithActorsData.Movie.Category
	MovieData.StoryLine = MovieWithActorsData.Movie.StoryLine
	MovieData.InternalRating = MovieWithActorsData.Movie.InternalRating
	MovieData.ReleaseDate = MovieWithActorsData.Movie.ReleaseDate
	MovieData.Status = MovieWithActorsData.Movie.Status
	MovieData.Actors = make([]dto.ActorInMovieRes, 0, len(MovieWithActorsData.Actors))

	for _, actor := range MovieWithActorsData.Actors {
		MovieData.Actors = append(MovieData.Actors, dto.ActorInMovieRes{
			ActorId:       actor.ActorId,
			Name:          actor.Name,
			ImageURL:      actor.ImageURL,
			Role:          actor.Role,
			CharacterName: actor.CharacterName,
		})
	}

	return MovieData, err

}

func (MS *MovieService) GetMovieByTitle(ctx context.Context, Title string) ([]dto.MovieSummaryResponse, error) {
	MoviesData, err := MS.MR.GetMovieByTitle(ctx, Title)
	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func (MS *MovieService) GetMoviesByCategory(ctx context.Context, Category string) ([]dto.MovieSummaryResponse, error) {

	if !slices.Contains(MovieCategories, Category) {
		return []dto.MovieSummaryResponse{}, apperrors.ErrInvalidCategoryInput
	}

	MoviesData, err := MS.MR.GetMoviesByCategory(ctx, Category)

	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func (MS *MovieService) GetMoviesByProducerName(ctx context.Context, ProducerName string) ([]dto.MovieSummaryResponse, error) {
	MoviesData, err := MS.MR.GetMoviesByProducerName(ctx, ProducerName)

	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func (MS *MovieService) GetTopRatedMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	MoviesData, err := MS.MR.GetAllMoviesByRating(ctx)
	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func mapMovieToSummary(movie models.Movie) dto.MovieSummaryResponse {
	return dto.MovieSummaryResponse{
		Title:          movie.Title,
		PosterUrl:      movie.PosterUrl,
		Category:       movie.Category,
		Id:             movie.Id,
		ImdbRating:     movie.ImdbRating,
		InternalRating: movie.InternalRating,
	}
}

func mapMoviesToSummaries(movies []models.Movie) []dto.MovieSummaryResponse {
	summaries := make([]dto.MovieSummaryResponse, 0, len(movies))
	for _, movie := range movies {
		summaries = append(summaries, mapMovieToSummary(movie))
	}
	return summaries
}

func (MS *MovieService) GetPopularMovies(ctx context.Context) ([]dto.PopularMovieResponse, error) {
	popularMovies, err := MS.MR.GetPopularMovies(ctx, HomeSectionLimit)
	if err != nil {
		return []dto.PopularMovieResponse{}, err
	}

	responses := make([]dto.PopularMovieResponse, 0, len(popularMovies))
	for _, pm := range popularMovies {
		responses = append(responses, dto.PopularMovieResponse{
			MovieSummaryResponse: mapMovieToSummary(pm.Movie),
			ReviewsCount:         pm.ReviewsCount,
		})
	}

	return responses, nil
}

func (MS *MovieService) GetHome(ctx context.Context) (dto.HomeResponse, error) {
	popularMovies, err := MS.GetPopularMovies(ctx)
	if err != nil {
		return dto.HomeResponse{}, err
	}

	topRatedMovies, err := MS.MR.GetTopRatedMovies(ctx)
	if err != nil {
		return dto.HomeResponse{}, err
	}

	upcomingMovies, err := MS.MR.GetUpcomingMoviesLimited(ctx)
	if err != nil {
		return dto.HomeResponse{}, err
	}

	return dto.HomeResponse{
		PopularMovies:  popularMovies,
		TopRatedMovies: mapMoviesToSummaries(topRatedMovies),
		UpcomingMovies: mapMoviesToSummaries(upcomingMovies),
		Categories:     slices.Clone(MovieCategories),
	}, nil
}

func resolveCanonicalCategory(category string) (string, bool) {
	for _, validCategory := range MovieCategories {
		if strings.EqualFold(validCategory, category) {
			return validCategory, true
		}
	}
	return "", false
}

func (MS *MovieService) ListMovies(ctx context.Context, query dto.MovieListQuery) (dto.PaginatedMoviesResponse, error) {
	page := query.Page
	if page <= 0 {
		return dto.PaginatedMoviesResponse{}, apperrors.ErrBadRequestData
	}

	limit := query.Limit
	if limit <= 0 {
		return dto.PaginatedMoviesResponse{}, apperrors.ErrBadRequestData
	}
	if limit > MaxMoviesPageLimit {
		limit = MaxMoviesPageLimit
	}

	search := strings.TrimSpace(query.Search)
	category := strings.TrimSpace(query.Category)
	if category != "" {
		canonical, ok := resolveCanonicalCategory(category)
		if !ok {
			return dto.PaginatedMoviesResponse{}, apperrors.ErrInvalidCategoryInput
		}
		category = canonical
	}

	offset := (page - 1) * limit
	movies, total, err := MS.MR.SearchMovies(ctx, search, category, limit, offset)
	if err != nil {
		return dto.PaginatedMoviesResponse{}, err
	}

	totalPages := 0
	if total > 0 {
		totalPages = (total + limit - 1) / limit
	}

	return dto.PaginatedMoviesResponse{
		Movies: mapMoviesToSummaries(movies),
		Pagination: dto.PaginationMeta{
			Page:       page,
			Limit:      limit,
			Total:      total,
			TotalPages: totalPages,
		},
	}, nil
}

func (MS *MovieService) GetUpcomingMovies(ctx context.Context) ([]dto.MovieSummaryResponse, error) {
	MoviesData, err := MS.MR.GetAllUpcomingMovies(ctx)
	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func (MS *MovieService) UpdateMovie(ctx context.Context, movieId int, MovieUpdateData dto.UpdateMovieReq, image io.Reader) error {
	if MovieUpdateData.ImdbRating != nil && (*MovieUpdateData.ImdbRating > 10 || *MovieUpdateData.ImdbRating < 0) {
		return apperrors.ErrInvalidRatingInput
	}

	fields := util.UpdateMovieReqToMap(MovieUpdateData)
	if image == nil {
		return MS.MR.UpdateMovie(ctx, movieId, fields)
	}
	if MS.CS == nil {
		return errors.New("Cloudinary service is not initialized")
	}

	existingMovie, err := MS.MR.GetMovieById(ctx, movieId)
	if err != nil {
		return err
	}
	oldPublicID := existingMovie.Movie.PosterPublicID

	newImage, err := MS.CS.UploadImage(ctx, image, "Movies")
	if err != nil {
		return err
	}

	fields["poster_url"] = newImage.URL
	fields["poster_public_id"] = newImage.PublicID
	if err := MS.MR.UpdateMovie(ctx, movieId, fields); err != nil {
		if newImage.PublicID != "" {
			_ = MS.CS.DeleteImage(ctx, newImage.PublicID)
		}
		return err
	}

	if oldPublicID != "" && oldPublicID != newImage.PublicID {
		return MS.CS.DeleteImage(ctx, oldPublicID)
	}
	return nil
}

func (MS *MovieService) DeleteMovie(ctx context.Context, movieId int) error {
	movie, err := MS.MR.GetMovieById(ctx, movieId)
	if err != nil {
		return err
	}

	posterPublicID := movie.Movie.PosterPublicID
	if err := MS.MR.DeleteMovie(ctx, movieId); err != nil {
		return err
	}

	if posterPublicID == "" {
		return nil
	}

	if MS.CS == nil {
		return fmt.Errorf("cleanup movie poster %q: %w", posterPublicID, errors.New("Cloudinary service is not initialized"))
	}
	if err := MS.CS.DeleteImage(ctx, posterPublicID); err != nil {
		return fmt.Errorf("cleanup movie poster %q: %w", posterPublicID, err)
	}

	return nil
}

func (MS *MovieService) GetMoviesByIds(ctx context.Context, MoviesIds []int) ([]dto.MovieSummaryResponse, error) {
	if len(MoviesIds) == 0 {
		return []dto.MovieSummaryResponse{}, nil
	}

	MoviesData, err := MS.MR.GetMoviesByIds(ctx, MoviesIds)
	if err != nil {
		return []dto.MovieSummaryResponse{}, err
	}

	var MoviesToReturn []dto.MovieSummaryResponse

	for _, Movie := range MoviesData {
		sMovie := dto.MovieSummaryResponse{
			Title:          Movie.Title,
			PosterUrl:      Movie.PosterUrl,
			Category:       Movie.Category,
			Id:             Movie.Id,
			ImdbRating:     Movie.ImdbRating,
			InternalRating: Movie.InternalRating,
		}
		MoviesToReturn = append(MoviesToReturn, sMovie)
	}

	return MoviesToReturn, nil
}

func isValidActorRole(role string) bool {
	return role == "star" || role == "guest"
}

func (MS *MovieService) AddActorToMovie(ctx context.Context, movieID int, req dto.AddMovieActorReq) error {
	if movieID <= 0 || req.ActorID <= 0 {
		return apperrors.ErrBadRequestData
	}

	role := strings.TrimSpace(req.Role)
	if !isValidActorRole(role) {
		return apperrors.ErrInvalidActorRole
	}

	var characterName *string
	if req.CharacterName != nil {
		trimmed := strings.TrimSpace(*req.CharacterName)
		if trimmed != "" {
			characterName = &trimmed
		}
	}

	return MS.MR.AddActorToMovie(ctx, models.MovieActor{
		MovieID:       movieID,
		ActorID:       req.ActorID,
		Role:          role,
		CharacterName: characterName,
	})
}

func (MS *MovieService) UpdateMovieActor(ctx context.Context, movieID int, actorID int, req dto.UpdateMovieActorReq) error {
	if movieID <= 0 || actorID <= 0 {
		return apperrors.ErrBadRequestData
	}

	if req.Role == nil && req.CharacterName == nil {
		return apperrors.ErrEmptyUpdate
	}

	var data models.UpdateMovieActorData
	if req.Role != nil {
		role := strings.TrimSpace(*req.Role)
		if !isValidActorRole(role) {
			return apperrors.ErrInvalidActorRole
		}
		data.Role = &role
	}

	if req.CharacterName != nil {
		trimmed := strings.TrimSpace(*req.CharacterName)
		data.CharacterName = &trimmed
	}

	return MS.MR.UpdateMovieActor(ctx, movieID, actorID, data)
}

func (MS *MovieService) RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error {
	if movieID <= 0 || actorID <= 0 {
		return apperrors.ErrBadRequestData
	}

	return MS.MR.RemoveActorFromMovie(ctx, movieID, actorID)
}
