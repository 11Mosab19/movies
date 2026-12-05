import { Link } from 'react-router-dom';
import { ROUTES } from '../../../shared/utils/constants.js';
import { RegisterForm } from '../components/RegisterForm.jsx';

export function RegisterPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-primary">Create account</h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        Start tracking films you want to see.
      </p>

      <div className="mt-6">
        <RegisterForm />
      </div>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link
          to={ROUTES.LOGIN}
          className="font-medium text-ink-primary underline decoration-primary underline-offset-4 hover:text-primary"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
