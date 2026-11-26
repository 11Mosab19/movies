export const APP_NAME = import.meta.env?.VITE_APP_NAME || 'ScreenLog';

export const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080';

export const ACCESS_TOKEN_HEADER = 'x-access-token';

export const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  REFRESH: '/auth/refresh',
  LOGOUT: '/auth/logout',
  CURRENT_USER: '/users/me',
};

export const MOVIE_ENDPOINTS = {
  HOME: '/home',
  BASE: '/movies',
  TOP_RATED: '/movies/top-rated',
  UPCOMING: '/movies/upcoming',
  byId: (id) => `/movies/${encodeURIComponent(id)}`,
  searchByTitle: (title) => `/movies/search/${encodeURIComponent(title)}`,
  byCategory: (category) => `/movies/category/${encodeURIComponent(category)}`,
  byProducer: (producerName) =>
    `/movies/producer/${encodeURIComponent(producerName)}`,
};

export const WATCHLIST_ENDPOINTS = {
  ME: '/users/me/watchlist',
  byMovieId: (movieId) => `/movies/${encodeURIComponent(movieId)}/watchlist`,
};

export const REVIEW_ENDPOINTS = {
  byMovieId: (movieId) => `/movies/${encodeURIComponent(movieId)}/reviews`,
  byReviewId: (reviewId) => `/reviews/${encodeURIComponent(reviewId)}`,
  byUserId: (userId) => `/users/${encodeURIComponent(userId)}/reviews`,
};

export const USER_ENDPOINTS = {
  ME: '/users/me',
  byId: (userId) => `/users/${encodeURIComponent(userId)}`,
};

export const ROUTES = {
  HOME: '/',
  MOVIES: '/movies',
  MOVIE_DETAILS: '/movies/:id',
  WATCHLIST: '/watchlist',
  PROFILE: '/profile',
  LOGIN: '/login',
  REGISTER: '/register',
};

export const AUTH_EVENTS = {
  UNAUTHORIZED: 'auth:unauthorized',
};

export const WATCHLIST_STATUS = {
  LISTED: 'listed',
  WATCHED: 'watched',
};

export const MOVIE_CATEGORIES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'War',
  'Western',
];

export const MOVIE_GENRES = MOVIE_CATEGORIES;
