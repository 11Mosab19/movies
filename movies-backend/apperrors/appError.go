package apperrors

import "net/http"

type AppError struct {
	Code    int
	Message string
}

func (ap *AppError) Error() string {
	return ap.Message
}

var (
	ErrInternalServerError = &AppError{
		Code:    http.StatusInternalServerError,
		Message: "internal server error",
	}

	ErrUserNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "user not found",
	}

	ErrEmailIsUsed = &AppError{
		Code:    http.StatusConflict,
		Message: "this email is used",
	}

	ErrWrongUserPassword = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "wrong user password",
	}

	ErrInvalidCredentials = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "invalid email or password",
	}

	ErrHashing = ErrInternalServerError

	ErrInvalidStatusInput = &AppError{
		Code:    http.StatusBadRequest,
		Message: "invalid status input",
	}

	ErrUnauthorized = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "not allowed",
	}

	ErrForbidden = &AppError{
		Code:    http.StatusForbidden,
		Message: "forbidden",
	}

	ErrWrongConfirmationPassword = &AppError{
		Code:    http.StatusBadRequest,
		Message: "wrong confirmation password",
	}

	ErrUnsupportedAuthenticationMethod = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "not supported",
	}

	ErrBadRequestData = &AppError{
		Code:    http.StatusBadRequest,
		Message: "bad request",
	}

	ErrMovieNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "movie not found",
	}

	ErrStarNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "star not found",
	}

	ErrProducerNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "producer not found",
	}

	ErrMovieAlreadyExists = &AppError{
		Code:    http.StatusConflict,
		Message: "movie already exists",
	}

	ErrEmptyUpdate = &AppError{
		Code:    http.StatusBadRequest,
		Message: "no fields provided for update",
	}

	ErrReviewAlreadyExists = &AppError{
		Code:    http.StatusConflict,
		Message: "review already exists",
	}

	ErrReviewNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "review not found",
	}

	ErrActorAlreadyExists = &AppError{
		Code:    http.StatusConflict,
		Message: "actor already exists",
	}

	ErrActorNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "actor not found",
	}

	ErrGenerateRefreshToken = ErrInternalServerError

	ErrInvalidRefreshToken = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "invalid refresh token",
	}

	ErrRefreshTokenExpired = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "refresh token expired",
	}

	ErrRefreshTokenReused = &AppError{
		Code:    http.StatusUnauthorized,
		Message: "refresh token reuse detected",
	}

	ErrTooManyRequests = &AppError{
		Code:    http.StatusTooManyRequests,
		Message: "too many requests",
	}

	ErrMovieAlreadyInWatchList = &AppError{
		Code:    http.StatusConflict,
		Message: "movie is already in watch list",
	}

	ErrWatchListEntryNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "watch list entry not found",
	}

	ErrInvalidRatingInput = &AppError{
		Code:    http.StatusBadRequest,
		Message: "Invalid rating input",
	}

	ErrInvalidCategoryInput = &AppError{
		Code:    http.StatusBadRequest,
		Message: "invalid category input",
	}

	ErrInvalidBirthDate = &AppError{
		Code:    http.StatusBadRequest,
		Message: "invalid birthdate data",
	}

	ErrInvalidWLStatus = &AppError{
		Code:    http.StatusBadRequest,
		Message: "invalid watch list movie status",
	}

	ErrActorAlreadyInMovie = &AppError{
		Code:    http.StatusConflict,
		Message: "actor is already in movie",
	}

	ErrMovieActorNotFound = &AppError{
		Code:    http.StatusNotFound,
		Message: "movie actor entry not found",
	}

	ErrInvalidActorRole = &AppError{
		Code:    http.StatusBadRequest,
		Message: "invalid actor role",
	}
)
