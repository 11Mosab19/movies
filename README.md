# Movies Backend API

A RESTful backend API for a movie catalog, actor filmography, user reviews, and personal watchlist platform built with **Go**, **Gin**, **PostgreSQL**, **JWT + Refresh Token Rotation**, and **Cloudinary**.

> For a detailed bilingual (Arabic / English) Software Requirements Specification covering system prerequisites, functional requirements, non-functional requirements, data rules, and security requirements, see [REQUIREMENTS.md](./REQUIREMENTS.md).

---

## Table of Contents

- [Features](#features)
- [Architecture & Project Structure](#architecture--project-structure)
- [Tech Stack & Dependencies](#tech-stack--dependencies)
- [Prerequisites](#prerequisites)
- [Environment Configuration](#environment-configuration)
- [Database Setup & Migrations](#database-setup--migrations)
- [Running the Application](#running-the-application)
- [Running Tests](#running-tests)
- [API Reference](#api-reference)
  - [Authentication](#authentication)
  - [Public Discovery & Profiles](#public-discovery--profiles)
  - [Authenticated User Endpoints](#authenticated-user-endpoints)
  - [Admin Endpoints](#admin-endpoints)
- [Security & Operational Design](#security--operational-design)
- [Error Handling](#error-handling)

---

## Features

- **Authentication & Session Security**
  - User registration and login using `bcrypt` password hashing (with dummy-hash timing-attack mitigation for unknown emails).
  - Short-lived HS256 JWT access tokens returned in the `X-Access-Token` response header and accepted via `Authorization: Bearer <token>`.
  - Cryptographically random refresh tokens stored as SHA-256 hashes in PostgreSQL and delivered via `HttpOnly` cookies (`refresh_token`).
  - Refresh token rotation with family tracking (`family_id`), absolute session lifetime enforcement, and reuse detection that revokes the entire token family and logs a security event.
  - Background worker for periodic cleanup of expired refresh tokens.
- **Role-Based Access Control (RBAC)**
  - Public endpoints for browsing movies, actors, reviews, and user profiles.
  - Authenticated `user` role for managing personal account, reviews, and watchlist.
  - Protected `admin` role for managing movies, actors, and movie cast assignments.
- **Movies & Cast Management**
  - Home feed (`GET /home`) aggregating popular movies (by review count), top-rated movies, upcoming movies, and supported categories.
  - Paginated, searchable, category-filterable movie listing (`GET /movies`), plus dedicated search by title, category, producer, top-rated, and upcoming endpoints.
  - Actor management and many-to-many movie-actor associations with `star` / `guest` roles and optional `character_name`.
- **Reviews & Automated Ratings**
  - One review per user per movie (`0`–`10` rating scale).
  - PostgreSQL trigger automatically recalculates `movies.internal_rating` on review insert, update, or delete.
- **Personal Watchlist**
  - Add/remove movies and toggle status between `listed` and `watched`.
- **Media Storage**
  - Multipart poster/photo uploads (up to 5 MiB) via **Cloudinary**, with rollback deletion if database persistence fails and cleanup when updating or deleting records.
- **Production Hardening**
  - Exact-origin credentialed CORS middleware (rejects `*` wildcard when credentials are enabled).
  - Thread-safe per-IP / per-user token-bucket rate limiters on auth and account mutation endpoints.
  - Structured logging (`log/slog`) and Gin HTTP logger with automatic redaction of credentials, JWTs, secrets, cookies, and emails.
  - Configurable HTTP server timeouts and graceful shutdown on `SIGINT` / `SIGTERM`.

---

## Architecture & Project Structure

The codebase follows a clean layered architecture with interface boundaries verified at compile time in `main_test.go`:

```text
HTTP Request
   │
   ▼
routes/        ──► Route registration & role/rate-limit grouping
   │
   ▼
middlewares/   ──► Redacted Logger, Recovery, CORS, Error Handler, JWT Auth, Rate Limiter
   │
   ▼
handlers/      ──► Request binding/validation, cookie/header handling, HTTP status mapping
   │
   ▼
services/      ──► Business logic, input rules, JWT/session lifecycle, Cloudinary orchestration
   │
   ▼
repositories/  ──► Parameterized SQL queries & transactions via database/sql + pgx/v5
   │
   ▼
PostgreSQL     ──► Relational schema, enums, indexes, and PL/pgSQL triggers
```

### Directory Layout

```text
movies-backend/
├── apperrors/       # Typed HTTP-aware application errors (AppError)
├── database/        # PostgreSQL connection pool configuration via pgx stdlib
├── dto/             # Request/response Data Transfer Objects & Gin binding rules
├── handlers/        # HTTP handlers (+ unit tests)
├── logging/         # Structured slog wrappers & sensitive-data redaction (+ tests)
├── middlewares/     # Auth/RBAC, CORS, Error middleware, Rate limiter (+ tests)
├── migrations/      # Sequential SQL up/down migrations (001 through 006)
├── models/          # Domain structs & JWT Claims
├── repositories/    # PostgreSQL data access layer (+ unit tests)
├── routes/          # Gin route wiring (+ route/RBAC tests)
├── services/        # Business logic & Cloudinary storage client (+ unit tests)
├── util/            # Refresh token generator/hasher, email normalizer, update mappers
├── example.env      # Environment variable template
├── go.mod           # Go module definition & dependencies (module: movies)
├── go.sum           # Cryptographic checksums for module dependencies
├── main.go          # Application composition root, DI wiring, server & cleanup worker
├── main_test.go     # Compile-time interface satisfaction checks & timeout tests
├── README.md        # Project documentation
└── REQUIREMENTS.md  # Bilingual SRS, prerequisites, and dependency specification
```

---

## Tech Stack & Dependencies

Managed via Go modules (`go.mod` / `go.sum`, module `movies`, `go 1.26.3`):

| Package | Version | Purpose |
| --- | --- | --- |
| `github.com/gin-gonic/gin` | `v1.12.0` | HTTP router, middleware pipeline, JSON/multipart binding |
| `github.com/jackc/pgx/v5` | `v5.11.0` | PostgreSQL driver (`pgx/v5/stdlib` & `pgconn` error handling) |
| `github.com/golang-jwt/jwt/v5` | `v5.3.1` | HS256 JWT access token generation & validation |
| `github.com/cloudinary/cloudinary-go/v2` | `v2.16.1` | Movie poster & actor photo upload/deletion |
| `github.com/joho/godotenv` | `v1.5.1` | `.env` file loading |
| `github.com/google/uuid` | `v1.5.0` | JWT ID (`jti`) & refresh token family UUID generation |
| `golang.org/x/crypto` | `v0.58.0` | `bcrypt` password hashing and verification |

---

## Prerequisites

- **Go**: `1.26.3` or newer (tested with Go `1.27.4`)
- **PostgreSQL**: PostgreSQL server with `gen_random_uuid()` support (built-in in PostgreSQL 13+)
- **Cloudinary Account**: Active Cloudinary credentials (`CLOUDINARY_URL`) for movie poster and actor photo uploads
- **Migration Runner** (recommended): [`golang-migrate`](https://github.com/golang-migrate/migrate) CLI or `psql` to execute the SQL files in `migrations/`

---

## Environment Configuration

Copy `example.env` to `.env` (or export variables directly in your environment):

```bash
cp example.env .env
```

### Required Environment Variables

| Variable | Description | Notes |
| --- | --- | --- |
| `DB_HOST` | PostgreSQL host | Required |
| `DB_PORT` | PostgreSQL port | Required |
| `DB_USER` | PostgreSQL username | Required |
| `DB_PASSWORD` | PostgreSQL password | Required |
| `DB_NAME` | PostgreSQL database name | Required |
| `SECRET_KEY` | HS256 JWT signing secret | Required; **must be at least 32 bytes** |
| `CLOUDINARY_URL` | Cloudinary connection string (`cloudinary://api_key:api_secret@cloud_name`) | Required |

> **Note on `example.env`:** `example.env` also contains placeholders for `CLOUD_NAME`, `API_KEY`, and `API_SECRET`, while `services/cloudinary.go` initializes the client strictly from `CLOUDINARY_URL`.

### Optional Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `DB_SSLMODE` | `require` | PostgreSQL SSL mode (e.g., `disable` for local dev, `require` for production) |
| `APP_ENV` | `""` | Set to `development`, `dev`, or `test` to default `COOKIE_SECURE` to `false`; any other value defaults `COOKIE_SECURE` to `true` |
| `CORS_ALLOWED_ORIGINS` | `""` (none allowed) | Comma-separated exact `http://` or `https://` origins (e.g. `http://localhost:3000`). Wildcard `*` is rejected |
| `COOKIE_SECURE` | `false` in `dev`/`test`, else `true` | Boolean controlling the `Secure` attribute on the refresh cookie |
| `COOKIE_SAMESITE` | `lax` | `lax`, `strict`, or `none` (`none` requires `COOKIE_SECURE=true`) |
| `COOKIE_PATH` | `/auth` | Cookie path attribute |
| `COOKIE_DOMAIN` | `""` | Cookie domain attribute |
| `JWT_ISSUER` | `movies-backend` | Expected/issued JWT `iss` claim |
| `JWT_AUDIENCE` | `movies-frontend` | Expected/issued JWT `aud` claim |
| `ACCESS_TOKEN_TTL` | `15m` | Go duration (`> 0` and `<= 30m`) |
| `REFRESH_TOKEN_TTL` | `168h` (7 days) | Go duration (`> 0`) |
| `ABSOLUTE_SESSION_LIFETIME` | `2160h` (90 days) | Max lifetime of a refresh token family (`>= REFRESH_TOKEN_TTL`) |
| `REFRESH_TOKEN_RETENTION` | `168h` (7 days) | Retention window before expired/revoked tokens are deleted (`>= 0`) |
| `REFRESH_TOKEN_CLEANUP_INTERVAL` | `1h` | Background cleanup interval (`> 0`) |
| `RATE_LIMIT_ENABLED` | `true` | Enable/disable auth rate limiting (`true` / `false`) |
| `RATE_LIMIT_WINDOW` | `1m` | Token-bucket refill window (positive Go duration) |
| `RATE_LIMIT_LOGIN_MAX` | `10` | Max login requests per window per IP |
| `RATE_LIMIT_REGISTER_MAX` | `5` | Max register requests per window per IP |
| `RATE_LIMIT_REFRESH_MAX` | `30` | Max refresh requests per window per IP |
| `RATE_LIMIT_PASSWORD_MAX` | `10` | Max `PATCH`/`DELETE /users/me` requests per window per user ID |
| `TRUSTED_PROXIES` | `nil` (none) | Comma-separated proxy IPs/CIDRs passed to Gin's `SetTrustedProxies` |
| `SERVER_READ_HEADER_TIMEOUT` | `5s` | HTTP `ReadHeaderTimeout` (positive Go duration) |
| `SERVER_READ_TIMEOUT` | `15s` | HTTP `ReadTimeout` (positive Go duration) |
| `SERVER_WRITE_TIMEOUT` | `30s` | HTTP `WriteTimeout` (positive Go duration) |
| `SERVER_IDLE_TIMEOUT` | `60s` | HTTP `IdleTimeout` (positive Go duration) |

---

## Database Setup & Migrations

1. Create a PostgreSQL database matching `DB_NAME`.
2. Apply all `*.up.sql` migrations in order (`migrations/001` through `migrations/006`):

| Migration | Description |
| --- | --- |
| `001_create_table` | Creates enums (`roles`, `status`, `watch_status`, `actor_role`), core tables (`movies`, `actors`, `users`, `reviews`, `watch_list`, `movie_actors`, `refresh_tokens`), and query indexes |
| `002_create_triggers` | Creates PL/pgSQL triggers for `users.updated_at`, `reviews.updated_at`, `watch_list.updated_at`, automatic refresh-token revocation on password change, and automatic `movies.internal_rating` recalculation |
| `003_add_character_name_to_movie_actors` | Adds `character_name` column to `movie_actors` |
| `004_add_cloudinary_image_fields` | Adds `poster_public_id` to `movies` and `image_url`, `image_public_id` to `actors` |
| `005_refresh_token_rotation_security` | Adds `family_id`, `absolute_expires_at`, `revoked_at`, and `replaced_by_hash` to `refresh_tokens` |
| `006_refresh_tokens_indexes` | Adds indexes on `refresh_tokens(user_id)`, `refresh_tokens(family_id)`, and `refresh_tokens(expires_at)` |

Example with `golang-migrate`:

```bash
migrate -path migrations -database "postgres://<user>:<password>@<host>:<port>/<db>?sslmode=disable" up
```

Or run each `migrations/00X_*.up.sql` file sequentially with `psql`.

> **Admin Account Note:** Public registration (`POST /auth/register`) always creates accounts with the default `'user'` role. To grant admin privileges, update the user's `role` to `'admin'` directly in PostgreSQL.

---

## Running the Application

Download dependencies and start the server:

```bash
go mod download
go run .
```

The HTTP server listens on **`:8080`** (`http://localhost:8080`).

---

## Running Tests

All unit and wiring tests use in-memory fakes/stubs (no live PostgreSQL or Cloudinary instance required):

```bash
go test -v ./...
```

Or run uncached across all packages:

```bash
go test -count=1 ./...
```

---

## API Reference

### Authentication

| Method | Path | Rate Limit | Request | Success Response |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/register` | 5 / `1m` (IP) | JSON: `email`, `password` (8–72 chars), `confirmation_password`, `full_name` | `201 Created` (`UserRes`) |
| `POST` | `/auth/login` | 10 / `1m` (IP) | JSON: `email`, `password` | `200 OK` (`LoginResponse`), sets `X-Access-Token` header & `refresh_token` cookie |
| `POST` | `/auth/refresh` | 30 / `1m` (IP) | Cookie: `refresh_token` | `200 OK` (`MessageResponse`), rotates cookie & sets new `X-Access-Token` |
| `POST` | `/auth/logout` | — | Cookie: `refresh_token` | `200 OK` (`MessageResponse`), revokes family & clears cookie |

### Public Discovery & Profiles

| Method | Path | Query / Params | Success Response |
| --- | --- | --- | --- |
| `GET` | `/home` | — | `200 OK` (`popular_movies`, `top_rated_movies`, `upcoming_movies`, `categories`) |
| `GET` | `/movies` | `?search=&category=&page=1&limit=10` (`limit` max `50`) | `200 OK` (`movies`, `pagination`) |
| `GET` | `/movies/search/:title` | Path: `title` | `200 OK` (`[]MovieSummaryResponse`) |
| `GET` | `/movies/category/:category` | Path: `category` (valid category name) | `200 OK` (`[]MovieSummaryResponse`) |
| `GET` | `/movies/producer/:producer_name` | Path: `producer_name` | `200 OK` (`[]MovieSummaryResponse`) |
| `GET` | `/movies/top-rated` | — | `200 OK` (`[]MovieSummaryResponse`) |
| `GET` | `/movies/upcoming` | — | `200 OK` (`[]MovieSummaryResponse`) |
| `GET` | `/movies/:id` | Path: `id` (`> 0`) | `200 OK` (`MovieDetailsResponse` with `actors`) |
| `GET` | `/actors` | `?name=` | `200 OK` (`[]ActorSummaryResponse`) |
| `GET` | `/actors/:id` | Path: `id` (`> 0`) | `200 OK` (`ActorDetailsResponse` with `movies`) |
| `GET` | `/movies/:id/reviews` | Path: `id` (movie ID) | `200 OK` (`[]MovieReviewResponse`) |
| `GET` | `/reviews/:id` | Path: `id` (review ID) | `200 OK` (`DetailedReviewResponse`) |
| `GET` | `/users/:id/reviews` | Path: `id` (user ID) | `200 OK` (`[]UserReviewResponse`) |
| `GET` | `/users/:id` | Path: `id` (user ID) | `200 OK` (`UserProfileResponse`) |

**Valid Movie Categories:**
`Action`, `Adventure`, `Animation`, `Comedy`, `Crime`, `Documentary`, `Drama`, `Family`, `Fantasy`, `History`, `Horror`, `Music`, `Mystery`, `Romance`, `Sci-Fi`, `Thriller`, `War`, `Western`.

### Authenticated User Endpoints

Requires header: `Authorization: Bearer <access_token>`

| Method | Path | Rate Limit | Request | Success Response |
| --- | --- | --- | --- | --- |
| `GET` | `/users/me` | — | — | `200 OK` (`UserProfileResponse`) |
| `PATCH` | `/users/me` | 10 / `1m` (User ID) | JSON (optional): `full_name`, `email`, `new_password` (8–72 chars), `old_password` (required if changing password) | `204 No Content` |
| `DELETE` | `/users/me` | 10 / `1m` (User ID) | JSON: `password` | `204 No Content` |
| `POST` | `/movies/:id/reviews` | — | JSON: `review`, `rating` (`0`–`10`) | `201 Created` |
| `PATCH` | `/reviews/:id` | — | JSON (optional): `review`, `rating` (`0`–`10`) | `200 OK` |
| `DELETE` | `/reviews/:id` | — | — | `204 No Content` |
| `GET` | `/users/me/watchlist` | — | — | `200 OK` (`[]WatchListMovieResponse`) |
| `POST` | `/movies/:id/watchlist` | — | — | `201 Created` |
| `PATCH` | `/movies/:id/watchlist` | — | JSON: `status` (`listed` or `watched`) | `200 OK` |
| `DELETE` | `/movies/:id/watchlist` | — | — | `204 No Content` |

### Admin Endpoints

Requires `Authorization: Bearer <access_token>` with `role = "admin"`.

| Method | Path | Request | Success Response |
| --- | --- | --- | --- |
| `POST` | `/movies` | `multipart/form-data`: `title`, `story_line`, `producer_name`, `category`, `release_date` (`YYYY-MM-DD`), `status` (`released`/`upcoming`), optional `imdb_rating` (`0`–`10`), `image` (max 5 MiB) | `201 Created` |
| `PATCH` | `/movies/:id` | `multipart/form-data`: any subset of the movie fields and/or `image` | `204 No Content` |
| `DELETE` | `/movies/:id` | — | `204 No Content` |
| `POST` | `/movies/:id/actors` | JSON: `actor_id`, `role` (`star` or `guest`), optional `character_name` | `201 Created` |
| `PATCH` | `/movies/:id/actors/:actor_id` | JSON: optional `role` (`star` or `guest`), `character_name` | `204 No Content` |
| `DELETE` | `/movies/:id/actors/:actor_id` | — | `204 No Content` |
| `POST` | `/actors` | `multipart/form-data`: `name`, `home_land`, `date_of_birth` (`YYYY-MM-DD`, not in future), `image` (max 5 MiB) | `201 Created` |
| `PATCH` | `/actors/:id` | `multipart/form-data`: any subset of `name`, `home_land`, `date_of_birth`, `image` | `204 No Content` |
| `DELETE` | `/actors/:id` | — | `204 No Content` |

---

## Security & Operational Design

- **CORS (`middlewares/cors.go`)**: Enforces exact-origin allowlisting from `CORS_ALLOWED_ORIGINS`, sets `Access-Control-Allow-Credentials: true`, and exposes `X-Access-Token`.
- **Rate Limiting (`middlewares/ratelimit.go`)**: In-memory token bucket limiter returning `429 Too Many Requests` with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` headers.
- **Log Redaction (`logging/logging.go`)**: Masks PostgreSQL/Cloudinary URL credentials, Bearer tokens, JWTs (`eyJ...`), `refresh_token` cookies, sensitive key-value pairs, and email addresses.
- **Password Change Revocation (`migrations/002_create_triggers.up.sql`)**: Updating `users.hashed_password` automatically deletes all active/existing refresh tokens for that user.

---

## Error Handling

All unhandled/application errors are processed centrally by `middlewares/errors.go`:

- Client errors (`AppError` with `Code < 500` and no unexpected internal cause) return their HTTP status code (`400`, `401`, `403`, `404`, `409`, `429`) and JSON body:
  ```json
  {
    "message": "error description"
  }
  ```
- Unexpected or internal errors (`5xx` or wrapped non-`AppError` causes) are redacted, logged via `slog`, and returned safely as `500 Internal Server Error` with `{"message": "internal server error"}`.
