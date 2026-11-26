import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { LoginForm } from '../components/LoginForm.jsx';

export function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-[#F3F1EC]">Sign in</h1>
      <p className="mt-1.5 text-sm text-[#9AA3B2]">
        Access your watchlist and reviews.
      </p>

      <div className="mt-6">
        <LoginForm />
      </div>

      <p className="mt-6 text-center text-sm text-[#9AA3B2]">
        New here?{' '}
        <Link
          to={ROUTES.REGISTER}
          className="font-medium text-[#E5A93B] hover:text-[#EFB84F]"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
