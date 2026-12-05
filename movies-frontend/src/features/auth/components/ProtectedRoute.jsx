import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useAuth } from '../hooks/useAuth.js';

export function ProtectedRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <Loader label="Checking session…" fullScreen />;
  }

  if (!isAuthenticated) {
    const redirectPath = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={ROUTES.LOGIN}
        replace
        state={{ from: redirectPath }}
      />
    );
  }

  return <Outlet />;
}
