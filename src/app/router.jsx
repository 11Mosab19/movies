import { createBrowserRouter } from 'react-router-dom';
import { GuestRoute } from '../features/auth/components/GuestRoute.jsx';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { RegisterPage } from '../features/auth/pages/RegisterPage.jsx';
import { MovieDetailsPage } from '../features/movies/pages/MovieDetailsPage.jsx';
import { MoviesPage } from '../features/movies/pages/MoviesPage.jsx';
import { ProfilePage } from '../features/users/pages/ProfilePage.jsx';
import { WatchlistPage } from '../features/watchlist/pages/WatchlistPage.jsx';
import { AuthLayout } from '../layouts/AuthLayout.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import { NotFoundPage } from '../shared/components/NotFoundPage.jsx';
import { ROUTES } from '../shared/utils/constants.js';

export const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      {
        path: ROUTES.HOME,
        element: <MoviesPage />,
      },
      {
        path: ROUTES.MOVIES,
        element: <MoviesPage />,
      },
      {
        path: ROUTES.MOVIE_DETAILS,
        element: <MovieDetailsPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: ROUTES.WATCHLIST,
            element: <WatchlistPage />,
          },
          {
            path: ROUTES.PROFILE,
            element: <ProfilePage />,
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    element: <GuestRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            path: ROUTES.LOGIN,
            element: <LoginPage />,
          },
          {
            path: ROUTES.REGISTER,
            element: <RegisterPage />,
          },
        ],
      },
    ],
  },
]);
