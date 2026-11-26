import { Navigate, Outlet } from 'react-router-dom';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useAuth } from '../hooks/useAuth.js';

export function GuestRoute() {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return <Loader label="Checking session…" fullScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return <Outlet />;
}
