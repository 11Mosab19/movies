import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { resolvePostLoginRedirect } from '../../../shared/utils/formatters.js';
import { useAuth } from '../hooks/useAuth.js';

export function GuestRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <Loader label="Checking session…" fullScreen />;
  }

  if (isAuthenticated) {
    const destination = resolvePostLoginRedirect(
      location.state?.from,
      ROUTES.HOME
    );
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
