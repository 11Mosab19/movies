package services

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"movies/apperrors"
	"movies/dto"
	"movies/models"

	"golang.org/x/crypto/bcrypt"
)

type fakeUserRepo struct {
	byEmail map[string]models.User
	byID    map[int]models.User
	nextID  int
}

func newFakeUserRepo() *fakeUserRepo {
	return &fakeUserRepo{
		byEmail: make(map[string]models.User),
		byID:    make(map[int]models.User),
		nextID:  1,
	}
}

func (f *fakeUserRepo) AddUser(ctx context.Context, user models.User) (models.User, error) {
	if _, exists := f.byEmail[user.Email]; exists {
		return models.User{}, apperrors.ErrEmailIsUsed
	}
	user.Id = f.nextID
	user.Role = "user"
	f.nextID++
	f.byEmail[user.Email] = user
	f.byID[user.Id] = user
	return user, nil
}

func (f *fakeUserRepo) UpdateUser(ctx context.Context, id int, userData models.UpdateUserData) error {
	user, ok := f.byID[id]
	if !ok {
		return apperrors.ErrUserNotFound
	}
	if userData.Email != "" {
		delete(f.byEmail, user.Email)
		user.Email = userData.Email
	}
	if userData.FullName != "" {
		user.FullName = userData.FullName
	}
	if userData.NewHashedPassword != "" {
		user.HashedPassword = userData.NewHashedPassword
	}
	f.byEmail[user.Email] = user
	f.byID[id] = user
	return nil
}

func (f *fakeUserRepo) GetUserByEmail(ctx context.Context, email string) (models.User, error) {
	for storedEmail, u := range f.byEmail {
		if strings.EqualFold(storedEmail, email) {
			return u, nil
		}
	}
	return models.User{}, apperrors.ErrUserNotFound
}

func (f *fakeUserRepo) GetUserById(ctx context.Context, userID int) (models.User, error) {
	u, ok := f.byID[userID]
	if !ok {
		return models.User{}, apperrors.ErrUserNotFound
	}
	return u, nil
}

func (f *fakeUserRepo) GetUserProfile(ctx context.Context, userID int) (models.UserProfile, error) {
	return models.UserProfile{}, nil
}

func (f *fakeUserRepo) DeleteUser(ctx context.Context, userID int) error {
	return nil
}

func TestUserServiceEmailNormalizationAndPasswordBounds(t *testing.T) {
	repo := newFakeUserRepo()
	svc := &UserService{UP: repo}
	ctx := context.Background()

	registered, err := svc.RegisterUser(ctx, dto.RegisterUserReq{
		Email:                "  Alice.User@Example.COM  ",
		Password:             "StrongPass123!",
		ConfirmationPassword: "StrongPass123!",
		FullName:             "  Alice User  ",
	})
	if err != nil {
		t.Fatalf("RegisterUser failed: %v", err)
	}
	if registered.Email != "alice.user@example.com" || registered.FullName != "Alice User" {
		t.Fatalf("expected normalized email & trimmed name, got %+v", registered)
	}

	// Duplicate with different case must fail
	if _, err := svc.RegisterUser(ctx, dto.RegisterUserReq{
		Email:                "ALICE.USER@example.com",
		Password:             "StrongPass123!",
		ConfirmationPassword: "StrongPass123!",
		FullName:             "Alice 2",
	}); !errors.Is(err, apperrors.ErrEmailIsUsed) {
		t.Fatalf("duplicate normalized email err = %v, want %v", err, apperrors.ErrEmailIsUsed)
	}

	// Login with mixed-case email and spaces succeeds
	loggedIn, err := svc.Login(ctx, dto.LoginRequest{
		Email:    "  ALICE.USER@Example.Com ",
		Password: "StrongPass123!",
	})
	if err != nil {
		t.Fatalf("Login with normalized email failed: %v", err)
	}
	if loggedIn.Email != "alice.user@example.com" {
		t.Fatalf("login email = %q, want alice.user@example.com", loggedIn.Email)
	}

	// Password > 72 bytes returns ErrBadRequestData instead of 500
	tooLong := strings.Repeat("a", 73)
	if _, err := svc.RegisterUser(ctx, dto.RegisterUserReq{
		Email:                "long@example.com",
		Password:             tooLong,
		ConfirmationPassword: tooLong,
		FullName:             "Long",
	}); !errors.Is(err, apperrors.ErrBadRequestData) {
		t.Fatalf("too long password err = %v, want %v", err, apperrors.ErrBadRequestData)
	}
}

func TestUserServiceLoginTimingConsistency(t *testing.T) {
	repo := newFakeUserRepo()
	hash, err := bcrypt.GenerateFromPassword([]byte("CorrectPassword123"), bcrypt.DefaultCost)
	if err != nil {
		t.Fatalf("hash error: %v", err)
	}
	_, _ = repo.AddUser(context.Background(), models.User{
		Email:          "exists@example.com",
		FullName:       "Exists",
		HashedPassword: string(hash),
	})

	svc := &UserService{UP: repo}
	ctx := context.Background()

	// Non-existing user must still run bcrypt verification against dummy hash
	startMissing := time.Now()
	_, errMissing := svc.Login(ctx, dto.LoginRequest{
		Email:    "missing@example.com",
		Password: "WrongPassword123",
	})
	durMissing := time.Since(startMissing)

	startWrongPass := time.Now()
	_, errWrongPass := svc.Login(ctx, dto.LoginRequest{
		Email:    "exists@example.com",
		Password: "WrongPassword123",
	})
	durWrongPass := time.Since(startWrongPass)

	if !errors.Is(errMissing, apperrors.ErrInvalidCredentials) || !errors.Is(errWrongPass, apperrors.ErrInvalidCredentials) {
		t.Fatalf("expected ErrInvalidCredentials for both, got missing=%v wrongPass=%v", errMissing, errWrongPass)
	}

	// Both must execute a real bcrypt comparison (non-trivial duration >= 10ms on standard CPU;
	// check relative ratio rather than strict hardware wall clock beyond 5ms).
	if durMissing < 5*time.Millisecond || durWrongPass < 5*time.Millisecond {
		t.Fatalf("expected bcrypt work for both missing (%v) and wrong password (%v)", durMissing, durWrongPass)
	}
}
