import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { LoginForm } from '../components/LoginForm.jsx';

export function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-primary">Sign in</h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        Access your watchlist and reviews.
      </p>

      <div className="mt-6">
        <LoginForm />
      </div>

      <p className="mt-6 text-center text-sm text-ink-muted">
        New here?{' '}
        <Link
          to={ROUTES.REGISTER}
          className="font-medium text-ink-primary underline decoration-primary underline-offset-4 hover:text-primary"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
