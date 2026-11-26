import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../features/auth/context/AuthProvider.jsx';
import { ErrorBoundary } from '../shared/components/ErrorBoundary.jsx';
import { router } from './router.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ErrorBoundary>
  );
}
