# ScreenLog Frontend

React single-page application for **ScreenLog** — a movie discovery, review, and watchlist platform built with React 19, Vite, Tailwind CSS v4, React Router v7, and Axios.

## Features

- **Discovery & Movie Catalog**
  - Home dashboard (`/`) featuring **Popular**, **Top Rated**, and **Upcoming** movie carousels, quick title search, and genre quick-links.
  - Paginated catalog explorer (`/movies`) with debounced title search, category filtering across 18 genres, and URL query-parameter sync (`?search=...&category=...`).
  - Dedicated collection pages for Popular (`/movies/popular`), Top Rated (`/movies/top-rated`), Upcoming (`/movies/upcoming`), and individual categories (`/movies/category/:category`).
  - Movie details view (`/movies/:id`) displaying poster, IMDb and ScreenLog internal ratings, release status (`released` / `upcoming`), release date, producer, storyline, cast members, watchlist toggle, and community reviews.
- **Actors & Filmographies**
  - Searchable actors directory (`/actors`) with debounced name search (`?name=...`).
  - Actor profile pages (`/actors/:id`) with portrait, homeland, date of birth, and linked filmography credits (`star` / `guest` roles and character names).
- **Watchlist & Reviews**
  - Personal watchlist (`/watchlist`) with **All**, **Listed**, and **Watched** tabs, status toggling (`listed` / `watched`), and removal.
  - Create, edit, and delete reviews on movie pages (0–10 rating, up to 1,200 characters).
  - Centralized **My Reviews** page (`/my-reviews`) to inspect, edit, and delete your posted reviews.
- **Authentication & Account Management**
  - Sign in (`/login`) and account registration (`/register`) with field-level validation and guest/protected route guards (`GuestRoute`, `ProtectedRoute`).
  - In-memory JWT access token handling paired with `withCredentials: true` cookie-based refresh (`POST /auth/refresh`) and `x-access-token` response header rotation.
  - Profile management (`/profile`) to update full name/email and change password.
- **Admin Management** *(when authenticated user has `role: "admin"`)*
  - Create, edit, and delete movies with `multipart/form-data` poster uploads (up to 5 MB) and status/release-date validation.
  - Manage movie cast credits (add, update role/character name, and remove cast members) with partial-failure recovery and retry support.
  - Create, edit, and delete actor profiles with photo uploads (up to 5 MB).
- **UI & Accessibility**
  - Responsive layout with a collapsible desktop sidebar, mobile navigation drawer, sticky header, and footer.
  - Dark theme by default with a runtime Light/Dark toggle (`ThemeProvider`) powered by Tailwind CSS v4 theme tokens.
  - Global `ErrorBoundary`, loading indicators, empty states, and image fallback placeholders (`MediaImage`).

## Tech Stack

| Category | Technology |
| --- | --- |
| UI Library | React 19 (`react`, `react-dom`) |
| Build Tool | Vite 8 (`@vitejs/plugin-react`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Routing | React Router v7 (`react-router-dom`) |
| HTTP Client | Axios |
| Linting | Oxlint (`oxlint`) |
| Testing | Node.js built-in test runner (`node --test`) |

## Getting Started

### Prerequisites

- **Node.js** (with `npm` and the built-in `node --test` runner)
- A running **ScreenLog** backend API server (configured by default at `http://localhost:8080`)

### Installation

```bash
git clone https://github.com/11Mosab19/movies-frontend.git
cd movies-frontend
npm install
```

### Environment Configuration

Create a `.env` file in the project root (note that `.env` files are excluded from git via `.gitignore`):

```env
VITE_API_BASE_URL=http://localhost:8080
VITE_APP_NAME=ScreenLog
```

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL of the backend REST API | `http://localhost:8080` |
| `VITE_APP_NAME` | Application brand name displayed in the UI | `ScreenLog` |

### Run Locally

```bash
npm run dev
```

Vite will start the local development server and print the local URL in your terminal.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with HMR |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |
| `npm run lint` | Run `oxlint` using `.oxlintrc.json` |
| `npm test` | Run all tests via `node --test tests/*.test.js` |

## Application Routes

| Path | Access | Description |
| --- | --- | --- |
| `/` | Public | Home dashboard (popular, top-rated, upcoming, categories) |
| `/movies` | Public | Explore movies with search, category filters, and pagination |
| `/movies/popular` | Public | Popular movies collection |
| `/movies/top-rated` | Public | Top-rated movies collection |
| `/movies/upcoming` | Public | Upcoming releases collection |
| `/movies/category/:category` | Public | Movies filtered by a canonical genre category |
| `/movies/:id` | Public | Movie details, cast, watchlist toggle, and reviews |
| `/actors` | Public | Actors directory with name search |
| `/actors/:id` | Public | Actor details and filmography |
| `/watchlist` | Protected | User watchlist (`all`, `listed`, `watched`) |
| `/my-reviews` | Protected | User's posted reviews with edit/delete actions |
| `/profile` | Protected | Profile details and password update |
| `/login` | Guest only | Sign in page |
| `/register` | Guest only | Registration page |
| `*` | Public | 404 Not Found page |

## API Integration & Auth Flow

The shared Axios instance in [`src/services/axios.js`](src/services/axios.js) is configured with `baseURL: API_BASE_URL`, a `15000ms` timeout, and `withCredentials: true`:

1. **In-Memory Access Tokens**: Access tokens are stored in memory ([`src/shared/utils/storage.js`](src/shared/utils/storage.js)) rather than `localStorage` and attached via `Authorization: Bearer <token>`.
2. **Header Token Capture**: Responses carrying an `x-access-token` header automatically update the active in-memory token.
3. **Session Hydration & Refresh**: On app startup, [`restoreAuthSession`](src/features/auth/context/authSession.js) calls `POST /auth/refresh` and fetches `GET /users/me`. On `401` responses for authenticated endpoints, the interceptor deduplicates concurrent refresh calls, retries the original request with the rotated token, and dispatches an `auth:unauthorized` event if refresh fails.
4. **FormData Uploads**: Movie and actor create/update requests automatically serialize payloads (including `image` file uploads) as `multipart/form-data`.

<details>
<summary>Expected Backend Endpoint Groups (defined in <code>src/shared/utils/constants.js</code>)</summary>

- **Auth**: `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/logout`
- **Users**: `GET /users/me`, `PATCH /users/me`, `DELETE /users/me`, `GET /users/:userId`
- **Movies & Cast**: `GET /home`, `GET /movies`, `POST /movies`, `GET /movies/:id`, `PATCH /movies/:id`, `DELETE /movies/:id`, `GET /movies/top-rated`, `GET /movies/upcoming`, `GET /movies/search/:title`, `GET /movies/category/:category`, `GET /movies/producer/:producerName`, `POST /movies/:movieId/actors`, `PATCH /movies/:movieId/actors/:actorId`, `DELETE /movies/:movieId/actors/:actorId`
- **Actors**: `GET /actors`, `POST /actors`, `GET /actors/:id`, `PATCH /actors/:id`, `DELETE /actors/:id`
- **Reviews**: `GET /movies/:movieId/reviews`, `POST /movies/:movieId/reviews`, `GET /reviews/:reviewId`, `PATCH /reviews/:reviewId`, `DELETE /reviews/:reviewId`, `GET /users/:userId/reviews`
- **Watchlist**: `GET /users/me/watchlist`, `POST /movies/:movieId/watchlist`, `PATCH /movies/:movieId/watchlist`, `DELETE /movies/:movieId/watchlist`

</details>

## Project Structure

```text
movies-frontend/
├── public/                 # Static assets (favicon.svg, icons.svg)
├── src/
│   ├── app/                # App providers, router, and route definitions
│   ├── features/           # Feature modules (api, components, hooks, pages, utils)
│   │   ├── actors/
│   │   ├── auth/
│   │   ├── movies/
│   │   ├── reviews/
│   │   ├── users/
│   │   └── watchlist/
│   ├── layouts/            # MainLayout, AuthLayout, Navbar, Sidebar, Footer, BrandMark
│   ├── services/           # Axios instance and auth refresh interceptors
│   ├── shared/             # Reusable UI components, ThemeProvider, hooks, and utils
│   ├── index.css           # Tailwind CSS v4 setup & light/dark theme variables
│   └── main.jsx            # Application entry point
├── tests/                  # Node test suites covering APIs, auth, validation, and UI logic
├── index.html              # HTML entry template
├── package.json            # Dependencies and npm scripts
├── vite.config.js          # Vite + React + Tailwind plugin configuration
└── .oxlintrc.json          # Oxlint configuration
```

## Testing

The `tests/` directory contains 22 test suites run via Node's native test runner (`npm test`), covering API mappers and request builders, Axios token refresh behavior, auth session lifecycle and validation, pagination and query helpers, image validation, storage, theme/layout helpers, and admin/user workflows.
