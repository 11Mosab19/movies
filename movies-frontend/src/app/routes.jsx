import { GuestRoute } from '../features/auth/components/GuestRoute.jsx';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { RegisterPage } from '../features/auth/pages/RegisterPage.jsx';
import { ActorDetailsPage } from '../features/actors/pages/ActorDetailsPage.jsx';
import { ActorsPage } from '../features/actors/pages/ActorsPage.jsx';
import { CategoryMoviesPage } from '../features/movies/pages/CategoryMoviesPage.jsx';
import { HomePage } from '../features/movies/pages/HomePage.jsx';
import { MovieDetailsPage } from '../features/movies/pages/MovieDetailsPage.jsx';
import { MoviesPage } from '../features/movies/pages/MoviesPage.jsx';
import { PopularMoviesPage } from '../features/movies/pages/PopularMoviesPage.jsx';
import { TopRatedMoviesPage } from '../features/movies/pages/TopRatedMoviesPage.jsx';
import { UpcomingMoviesPage } from '../features/movies/pages/UpcomingMoviesPage.jsx';
import { ProfilePage } from '../features/users/pages/ProfilePage.jsx';
import { MyReviewsPage } from '../features/reviews/pages/MyReviewsPage.jsx';
import { WatchlistPage } from '../features/watchlist/pages/WatchlistPage.jsx';
import { AuthLayout } from '../layouts/AuthLayout.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import { NotFoundPage } from '../shared/components/NotFoundPage.jsx';
import { ROUTES } from '../shared/utils/constants.js';

export const appRoutes = [
  {
    element: <MainLayout />,
    children: [
      {
        path: ROUTES.HOME,
        element: <HomePage />,
      },
      {
        path: ROUTES.MOVIES,
        element: <MoviesPage />,
      },
      {
        path: ROUTES.MOVIES_POPULAR,
        element: <PopularMoviesPage />,
      },
      {
        path: ROUTES.MOVIES_TOP_RATED,
        element: <TopRatedMoviesPage />,
      },
      {
        path: ROUTES.MOVIES_UPCOMING,
        element: <UpcomingMoviesPage />,
      },
      {
        path: ROUTES.MOVIES_CATEGORY,
        element: <CategoryMoviesPage />,
      },
      {
        path: ROUTES.MOVIE_DETAILS,
        element: <MovieDetailsPage />,
      },
      {
        path: ROUTES.ACTORS,
        element: <ActorsPage />,
      },
      {
        path: ROUTES.ACTOR_DETAILS,
        element: <ActorDetailsPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: ROUTES.MY_REVIEWS,
            element: <MyReviewsPage />,
          },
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
];
