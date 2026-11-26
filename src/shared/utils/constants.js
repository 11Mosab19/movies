export const APP_NAME = import.meta.env.VITE_APP_NAME || 'ScreenLog';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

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
  WANT_TO_WATCH: 'want_to_watch',
  WATCHED: 'watched',
};

export const MOVIE_GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
];
