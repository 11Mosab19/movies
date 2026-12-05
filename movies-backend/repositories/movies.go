package repositories

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"movies/apperrors"
	db "movies/database"
	"movies/models"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

type MoviesRepo struct {
	DB *db.Database
}

func isValidMovieStatus(status string) bool {
	return status == "released" || status == "upcoming"
}

func (MR *MoviesRepo) AddMovie(ctx context.Context, Movie models.Movie) error {
	if !isValidMovieStatus(Movie.Status) {
		return apperrors.ErrInvalidStatusInput
	}

	AddMovieQuery := `INSERT INTO movies (title, story_line, producer_name, category, release_date, poster_url, poster_public_id, status, imdb_rating)
	VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);`
	_, err := MR.DB.DB.ExecContext(ctx, AddMovieQuery, Movie.Title, Movie.StoryLine, Movie.ProducerName, Movie.Category, Movie.ReleaseDate, Movie.PosterUrl, Movie.PosterPublicID, Movie.Status, Movie.ImdbRating)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return apperrors.ErrMovieAlreadyExists
		}
		return err
	}
	return nil
}

func (MR *MoviesRepo) DeleteMovie(ctx context.Context, MovieId int) error {
	RemoveMovieQuery := `DELETE FROM movies WHERE id=$1;`
	result, err := MR.DB.DB.ExecContext(ctx, RemoveMovieQuery, MovieId)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return apperrors.ErrMovieNotFound
	}

	return nil

}

func (MR *MoviesRepo) GetMovieByTitle(ctx context.Context, MovieTitle string) ([]models.Movie, error) {
	GetMovieQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating
	FROM movies WHERE title ILIKE $1;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMovieQuery, "%"+MovieTitle+"%")
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil

}

func (MR *MoviesRepo) GetAllMoviesByRating(ctx context.Context) ([]models.Movie, error) {
	GetMovieQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating
	FROM movies ORDER BY imdb_rating DESC NULLS LAST;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMovieQuery)
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil

}

func (MR *MoviesRepo) GetMovieById(ctx context.Context, MovieId int) (models.MovieWithActors, error) {
	GetMovieQuery := `SELECT m.id,m.title,m.story_line,m.producer_name,m.category,m.release_date,m.poster_url,COALESCE(m.poster_public_id, ''),m.status,m.imdb_rating,m.internal_rating,
	ma.actor_id,a.name,COALESCE(a.image_url, ''),ma.movie_id,ma.role,ma.character_name
	FROM movies AS m
	LEFT JOIN movie_actors AS ma ON ma.movie_id = m.id
	LEFT JOIN actors AS a ON a.id = ma.actor_id
	WHERE m.id=$1;`

	var Movie models.MovieWithActors
	Movie.Actors = make([]models.ActorInMovie, 0)

	rows, err := MR.DB.DB.QueryContext(ctx, GetMovieQuery, MovieId)
	if err != nil {
		return models.MovieWithActors{}, err
	}
	defer rows.Close()

	for rows.Next() {
		var Actor models.ActorInMovie
		var ActorId sql.NullInt64
		var ActorName sql.NullString
		var ActorImageURL sql.NullString
		var ActorMovieId sql.NullInt64
		var Role sql.NullString
		var CharacterName sql.NullString

		err := rows.Scan(
			&Movie.Movie.Id, &Movie.Movie.Title, &Movie.Movie.StoryLine,
			&Movie.Movie.ProducerName, &Movie.Movie.Category,
			&Movie.Movie.ReleaseDate, &Movie.Movie.PosterUrl, &Movie.Movie.PosterPublicID,
			&Movie.Movie.Status, &Movie.Movie.ImdbRating, &Movie.Movie.InternalRating,
			&ActorId, &ActorName, &ActorImageURL, &ActorMovieId, &Role, &CharacterName,
		)
		if err != nil {
			return models.MovieWithActors{}, err
		}

		if ActorId.Valid {
			Actor.ActorId = int(ActorId.Int64)
			Actor.Name = ActorName.String
			Actor.ImageURL = ActorImageURL.String
			Actor.MovieId = int(ActorMovieId.Int64)
			Actor.Role = Role.String
			Actor.CharacterName = CharacterName.String
			Movie.Actors = append(Movie.Actors, Actor)
		}
	}

	if err := rows.Err(); err != nil {
		return models.MovieWithActors{}, err
	}

	if Movie.Movie.Id == 0 {
		return models.MovieWithActors{}, apperrors.ErrMovieNotFound
	}

	return Movie, nil
}

func (MR *MoviesRepo) GetMoviesByProducerName(ctx context.Context, ProducerName string) ([]models.Movie, error) {
	GetMovieQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating
	FROM movies WHERE producer_name ILIKE $1;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMovieQuery, "%"+ProducerName+"%")
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil

}

func (MR *MoviesRepo) GetMoviesByCategory(ctx context.Context, Category string) ([]models.Movie, error) {
	GetMovieQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating
	FROM movies WHERE category ILIKE $1;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMovieQuery, "%"+Category+"%")
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil
}

func (MR *MoviesRepo) GetUpcomingMoviesLimited(ctx context.Context) ([]models.Movie, error) {
	GetMoviesQuery := `SELECT id,title, story_line, producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating FROM movies
    WHERE release_date > CURRENT_DATE OR status = 'upcoming'
    ORDER BY release_date ASC NULLS LAST LIMIT 10;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMoviesQuery)
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil
}

func (MR *MoviesRepo) GetAllUpcomingMovies(ctx context.Context) ([]models.Movie, error) {
	GetMoviesQuery := `SELECT id,title, story_line, producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating FROM movies
    WHERE release_date > CURRENT_DATE OR status = 'upcoming'
    ORDER BY release_date ASC NULLS LAST;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMoviesQuery)
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil
}

func (MR *MoviesRepo) GetTopRatedMovies(ctx context.Context) ([]models.Movie, error) {
	GetMoviesQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating FROM movies
	ORDER BY imdb_rating DESC NULLS LAST LIMIT 10;`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMoviesQuery)
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil
}

func (MR *MoviesRepo) GetPopularMovies(ctx context.Context, limit int) ([]models.PopularMovie, error) {
	if limit <= 0 {
		limit = 10
	}

	query := `SELECT
		m.id, m.title, m.story_line, m.producer_name, m.category,
		m.release_date, m.poster_url, COALESCE(m.poster_public_id, ''),
		m.status, m.imdb_rating, m.internal_rating,
		COUNT(r.id) AS reviews_count
	FROM movies AS m
	LEFT JOIN reviews AS r ON r.movie_id = m.id
	GROUP BY m.id
	ORDER BY reviews_count DESC, m.internal_rating DESC, m.id ASC
	LIMIT $1;`

	rows, err := MR.DB.DB.QueryContext(ctx, query, limit)
	if err != nil {
		return []models.PopularMovie{}, err
	}
	defer rows.Close()

	movies := make([]models.PopularMovie, 0)
	for rows.Next() {
		var pm models.PopularMovie
		err := rows.Scan(
			&pm.Movie.Id,
			&pm.Movie.Title,
			&pm.Movie.StoryLine,
			&pm.Movie.ProducerName,
			&pm.Movie.Category,
			&pm.Movie.ReleaseDate,
			&pm.Movie.PosterUrl,
			&pm.Movie.PosterPublicID,
			&pm.Movie.Status,
			&pm.Movie.ImdbRating,
			&pm.Movie.InternalRating,
			&pm.ReviewsCount,
		)
		if err != nil {
			return []models.PopularMovie{}, err
		}
		movies = append(movies, pm)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil
}

func escapeLikePattern(input string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(input)
}

func buildMoviesFilterQuery(search string, category string) (string, []any) {
	conditions := make([]string, 0, 2)
	args := make([]any, 0, 4)

	if search != "" {
		args = append(args, "%"+escapeLikePattern(search)+"%")
		conditions = append(conditions, fmt.Sprintf(`title ILIKE $%d ESCAPE '\'`, len(args)))
	}

	if category != "" {
		args = append(args, category)
		conditions = append(conditions, fmt.Sprintf("category = $%d", len(args)))
	}

	if len(conditions) == 0 {
		return "", args
	}
	return "WHERE " + strings.Join(conditions, " AND "), args
}

func (MR *MoviesRepo) SearchMovies(
	ctx context.Context,
	search string,
	category string,
	limit int,
	offset int,
) ([]models.Movie, int, error) {
	whereClause, filterArgs := buildMoviesFilterQuery(search, category)

	countQuery := "SELECT COUNT(*) FROM movies"
	if whereClause != "" {
		countQuery += " " + whereClause
	}
	countQuery += ";"

	var total int
	if err := MR.DB.DB.QueryRowContext(ctx, countQuery, filterArgs...).Scan(&total); err != nil {
		return nil, 0, err
	}

	if total == 0 {
		return []models.Movie{}, 0, nil
	}

	limitPlaceholder := len(filterArgs) + 1
	offsetPlaceholder := len(filterArgs) + 2

	dataQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating
	FROM movies`
	if whereClause != "" {
		dataQuery += " " + whereClause
	}
	dataQuery += fmt.Sprintf(
		" ORDER BY imdb_rating DESC NULLS LAST, internal_rating DESC, id ASC LIMIT $%d OFFSET $%d;",
		limitPlaceholder,
		offsetPlaceholder,
	)

	dataArgs := append(append([]any{}, filterArgs...), limit, offset)
	rows, err := MR.DB.DB.QueryContext(ctx, dataQuery, dataArgs...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)
	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(
			&Movie.Id,
			&Movie.Title,
			&Movie.StoryLine,
			&Movie.ProducerName,
			&Movie.Category,
			&Movie.ReleaseDate,
			&Movie.PosterUrl,
			&Movie.PosterPublicID,
			&Movie.Status,
			&Movie.ImdbRating,
			&Movie.InternalRating,
		)
		if err != nil {
			return nil, 0, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	return movies, total, nil
}

func (MR *MoviesRepo) GetMoviesByIds(ctx context.Context, Ids []int) ([]models.Movie, error) {
	GetMoviesQuery := `SELECT id,title,story_line,producer_name,category,release_date,poster_url,COALESCE(poster_public_id, ''),status,imdb_rating,internal_rating FROM movies
	WHERE id = ANY($1) ORDER BY array_position($1::int[], id);`

	rows, err := MR.DB.DB.QueryContext(ctx, GetMoviesQuery, Ids)
	if err != nil {
		return []models.Movie{}, err
	}
	defer rows.Close()

	movies := make([]models.Movie, 0)

	for rows.Next() {
		var Movie models.Movie
		err := rows.Scan(&Movie.Id, &Movie.Title, &Movie.StoryLine, &Movie.ProducerName, &Movie.Category, &Movie.ReleaseDate, &Movie.PosterUrl, &Movie.PosterPublicID, &Movie.Status, &Movie.ImdbRating, &Movie.InternalRating)
		if err != nil {
			return []models.Movie{}, err
		}
		movies = append(movies, Movie)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return movies, nil

}

// dynamic query
func (MR *MoviesRepo) UpdateMovie(ctx context.Context, id int, fields map[string]interface{}) error {
	if len(fields) == 0 {
		return apperrors.ErrEmptyUpdate
	}

	AllowedFields := map[string]bool{
		"title":            true,
		"story_line":       true,
		"producer_name":    true,
		"category":         true,
		"release_date":     true,
		"poster_url":       true,
		"poster_public_id": true,
		"status":           true,
		"imdb_rating":      true,
	}

	UpdateMovieQuery := "UPDATE movies SET "
	args := make([]interface{}, 0, len(fields)+1)

	i := 1

	for field, value := range fields {
		if !AllowedFields[field] {
			return fmt.Errorf("invalid field: %s", field)
		}
		if field == "status" {
			status, ok := value.(string)
			if !ok || !isValidMovieStatus(status) {
				return apperrors.ErrInvalidStatusInput
			}
		}

		if i > 1 {
			UpdateMovieQuery += ", "
		}

		UpdateMovieQuery += fmt.Sprintf("%s = $%d", field, i)
		args = append(args, value)
		i++
	}

	UpdateMovieQuery += fmt.Sprintf(" WHERE id = $%d", i)
	args = append(args, id)

	result, err := MR.DB.DB.ExecContext(ctx, UpdateMovieQuery, args...)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return apperrors.ErrMovieNotFound
	}

	return nil
}

func (MR *MoviesRepo) AddActorToMovie(ctx context.Context, movieActor models.MovieActor) error {
	var exists int
	if err := MR.DB.DB.QueryRowContext(ctx, `SELECT 1 FROM movies WHERE id = $1;`, movieActor.MovieID).Scan(&exists); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return apperrors.ErrMovieNotFound
		}
		return err
	}

	if err := MR.DB.DB.QueryRowContext(ctx, `SELECT 1 FROM actors WHERE id = $1;`, movieActor.ActorID).Scan(&exists); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return apperrors.ErrActorNotFound
		}
		return err
	}

	var characterName any
	if movieActor.CharacterName != nil {
		characterName = *movieActor.CharacterName
	}

	insertQuery := `INSERT INTO movie_actors (movie_id, actor_id, role, character_name) VALUES ($1, $2, $3, $4);`
	if _, err := MR.DB.DB.ExecContext(ctx, insertQuery, movieActor.MovieID, movieActor.ActorID, movieActor.Role, characterName); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) {
			switch pgErr.Code {
			case "23505":
				return apperrors.ErrActorAlreadyInMovie
			case "23503":
				if strings.Contains(pgErr.ConstraintName, "actor") {
					return apperrors.ErrActorNotFound
				}
				return apperrors.ErrMovieNotFound
			}
		}
		return err
	}

	return nil
}

func (MR *MoviesRepo) UpdateMovieActor(ctx context.Context, movieID int, actorID int, data models.UpdateMovieActorData) error {
	var queryBuilder strings.Builder
	queryBuilder.WriteString("UPDATE movie_actors SET ")

	args := make([]any, 0, 4)
	argID := 1

	if data.Role != nil {
		queryBuilder.WriteString(fmt.Sprintf("role = $%d, ", argID))
		args = append(args, *data.Role)
		argID++
	}

	if data.CharacterName != nil {
		var charName any
		if *data.CharacterName != "" {
			charName = *data.CharacterName
		}
		queryBuilder.WriteString(fmt.Sprintf("character_name = $%d, ", argID))
		args = append(args, charName)
		argID++
	}

	if len(args) == 0 {
		return apperrors.ErrEmptyUpdate
	}

	query := strings.TrimSuffix(queryBuilder.String(), ", ")
	query += fmt.Sprintf(" WHERE movie_id = $%d AND actor_id = $%d;", argID, argID+1)
	args = append(args, movieID, actorID)

	result, err := MR.DB.DB.ExecContext(ctx, query, args...)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return apperrors.ErrMovieActorNotFound
	}

	return nil
}

func (MR *MoviesRepo) RemoveActorFromMovie(ctx context.Context, movieID int, actorID int) error {
	deleteQuery := `DELETE FROM movie_actors WHERE movie_id = $1 AND actor_id = $2;`

	result, err := MR.DB.DB.ExecContext(ctx, deleteQuery, movieID, actorID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return apperrors.ErrMovieActorNotFound
	}

	return nil
}
