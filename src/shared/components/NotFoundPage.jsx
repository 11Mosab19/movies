import { Link } from 'react-router-dom';
import { ROUTES } from '../utils/constants.js';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center justify-center py-24 text-center">
      <p className="text-sm font-medium text-ink-muted">404</p>
      <h1 className="mt-2 text-3xl font-bold text-ink-primary">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-ink-muted">
        The page you requested does not exist or has been moved.
      </p>
      <Link
        to={ROUTES.HOME}
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
      >
        Back to movies
      </Link>
    </section>
  );
}
