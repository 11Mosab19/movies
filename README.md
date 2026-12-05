# Movies / ScreenLog

Full-stack movie catalog, actor filmography, user reviews, and personal watchlist platform combining the Go REST API backend and the React frontend in a single repository.

## Repository Structure

```text
.
├── movies-backend/    # Go + Gin + PostgreSQL REST API
└── movies-frontend/   # React 19 + Vite + Tailwind CSS v4 SPA
```

## Documentation & Requirements

- **Backend**: [movies-backend/README.md](./movies-backend/README.md) · [movies-backend/requirements.txt](./movies-backend/requirements.txt)
- **Frontend**: [movies-frontend/README.md](./movies-frontend/README.md) · [movies-frontend/requirements.txt](./movies-frontend/requirements.txt)

## Quick Start

### 1. Backend (`movies-backend/`)

```bash
cd movies-backend
cp example.env .env
# Configure PostgreSQL, SECRET_KEY (>=32 bytes), and CLOUDINARY_URL in .env
go mod download
go run .
```

The backend API listens on `http://localhost:8080`.

### 2. Frontend (`movies-frontend/`)

```bash
cd movies-frontend
npm install
npm run dev
```

Ensure `VITE_API_BASE_URL=http://localhost:8080` is set in `movies-frontend/.env` and `CORS_ALLOWED_ORIGINS` in `movies-backend/.env` includes your frontend dev server origin.
