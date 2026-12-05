package services

import (
	"context"
	"errors"
	"fmt"
	"movies/apperrors"
	"movies/dto"
	"movies/models"
	"movies/util"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

type UserRepository interface {
	AddUser(ctx context.Context, user models.User) (models.User, error)
	UpdateUser(ctx context.Context, id int, userData models.UpdateUserData) error
	GetUserByEmail(ctx context.Context, email string) (models.User, error)
	GetUserById(ctx context.Context, userID int) (models.User, error)
	GetUserProfile(ctx context.Context, userID int) (models.UserProfile, error)
	DeleteUser(ctx context.Context, userID int) error
}

// dummyPasswordHash is compared during login when an account does not exist
// so response timing stays comparable to an existing account with a wrong password.
var dummyPasswordHash = mustGenerateDummyHash()

func mustGenerateDummyHash() []byte {
	hash, err := bcrypt.GenerateFromPassword([]byte("dummy-timing-mitigation-password"), bcrypt.DefaultCost)
	if err != nil {
		panic(fmt.Sprintf("generate dummy bcrypt hash: %v", err))
	}
	return hash
}

type UserService struct {
	UP UserRepository
}

func (US *UserService) Login(ctx context.Context, LoginData dto.LoginRequest) (dto.UserRes, error) {
	normalizedEmail := util.NormalizeEmail(LoginData.Email)
	if normalizedEmail == "" {
		_ = bcrypt.CompareHashAndPassword(dummyPasswordHash, []byte(LoginData.Password))
		return dto.UserRes{}, apperrors.ErrInvalidCredentials
	}

	User, err := US.UP.GetUserByEmail(ctx, normalizedEmail)
	if err != nil {
		if errors.Is(err, apperrors.ErrUserNotFound) {
			_ = bcrypt.CompareHashAndPassword(dummyPasswordHash, []byte(LoginData.Password))
			return dto.UserRes{}, apperrors.ErrInvalidCredentials
		}
		return dto.UserRes{}, err
	}
	err = bcrypt.CompareHashAndPassword([]byte(User.HashedPassword), []byte(LoginData.Password))
	if err != nil {
		return dto.UserRes{}, apperrors.ErrInvalidCredentials
	}

	var ResUser = dto.UserRes{
		Id:       User.Id,
		Email:    util.NormalizeEmail(User.Email),
		FullName: User.FullName,
		Role:     User.Role,
	}
	return ResUser, err
}

func (US *UserService) RegisterUser(ctx context.Context, registerData dto.RegisterUserReq) (dto.UserRes, error) {
	normalizedEmail := util.NormalizeEmail(registerData.Email)
	trimmedName := strings.TrimSpace(registerData.FullName)
	if normalizedEmail == "" || trimmedName == "" {
		return dto.UserRes{}, apperrors.ErrBadRequestData
	}

	if registerData.Password != registerData.ConfirmationPassword {
		return dto.UserRes{}, apperrors.ErrWrongConfirmationPassword
	}

	var user models.User
	HashedPassword, err := bcrypt.GenerateFromPassword([]byte(registerData.Password), bcrypt.DefaultCost)
	if err != nil {
		if errors.Is(err, bcrypt.ErrPasswordTooLong) {
			return dto.UserRes{}, apperrors.ErrBadRequestData
		}
		return dto.UserRes{}, fmt.Errorf("hash registration password: %w", err)
	}
	registerData.Password = string(HashedPassword)

	user.Email = normalizedEmail
	user.FullName = trimmedName
	user.HashedPassword = registerData.Password

	user, err = US.UP.AddUser(ctx, user)
	if err != nil {
		return dto.UserRes{}, err
	}

	var ResUser = dto.UserRes{
		Id:       user.Id,
		Email:    user.Email,
		FullName: user.FullName,
		Role:     user.Role,
	}

	return ResUser, nil

}

func (US *UserService) UpdateUserData(ctx context.Context, UpdateUserData dto.UpdateUserRequest, UserId int) error {

	User, err := US.UP.GetUserById(ctx, UserId)
	if err != nil {
		return err
	}

	var UpdateData models.UpdateUserData

	UpdateData.FullName = strings.TrimSpace(UpdateUserData.FullName)
	if UpdateUserData.Email != "" {
		UpdateData.Email = util.NormalizeEmail(UpdateUserData.Email)
	}

	if UpdateUserData.NewPassword != "" {

		if UpdateUserData.OldPassword == "" {
			return apperrors.ErrBadRequestData
		}

		err := bcrypt.CompareHashAndPassword([]byte(User.HashedPassword), []byte(UpdateUserData.OldPassword))

		if err != nil {
			return apperrors.ErrWrongUserPassword
		}

		HashedPassword, err := bcrypt.GenerateFromPassword([]byte(UpdateUserData.NewPassword), bcrypt.DefaultCost)

		if err != nil {
			if errors.Is(err, bcrypt.ErrPasswordTooLong) {
				return apperrors.ErrBadRequestData
			}
			return fmt.Errorf("hash updated password: %w", err)
		}

		UpdateData.NewHashedPassword = string(HashedPassword)
	}

	err = US.UP.UpdateUser(ctx, UserId, UpdateData)
	if err != nil {
		return err
	}
	return nil
}

func (US *UserService) GetUserProfile(ctx context.Context, userID int) (dto.UserProfileResponse, error) {
	profile, err := US.UP.GetUserProfile(ctx, userID)
	if err != nil {
		return dto.UserProfileResponse{}, err
	}

	response := dto.UserProfileResponse{
		FullName:     profile.FullName,
		Reviews:      make([]dto.UserProfileReview, 0, len(profile.Reviews)),
		TotalReviews: profile.TotalReviews,
	}
	for _, review := range profile.Reviews {
		response.Reviews = append(response.Reviews, dto.UserProfileReview{
			ID:        review.ID,
			Rating:    review.Rating,
			Review:    review.Review,
			MovieURL:  review.MovieURL,
			MovieName: review.MovieName,
		})
	}

	return response, nil
}

func (US *UserService) VerifyPassword(ctx context.Context, userID int, password string) error {
	user, err := US.UP.GetUserById(ctx, userID)
	if err != nil {
		return err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.HashedPassword), []byte(password)); err != nil {
		return apperrors.ErrWrongUserPassword
	}

	return nil
}

func (US *UserService) DeleteUser(ctx context.Context, userID int, request dto.DeleteUserReq) error {
	if err := US.VerifyPassword(ctx, userID, request.Password); err != nil {
		return err
	}

	return US.UP.DeleteUser(ctx, userID)
}
