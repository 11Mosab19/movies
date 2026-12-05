import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../features/auth/context/AuthProvider.jsx';
import { ErrorBoundary } from '../shared/components/ErrorBoundary.jsx';
import { ThemeProvider } from '../shared/context/ThemeProvider.jsx';
import { router } from './router.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
