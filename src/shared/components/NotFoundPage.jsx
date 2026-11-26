import { Link } from 'react-router-dom';
import { ROUTES } from '../utils/constants.js';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center justify-center py-24 text-center">
      <p className="text-sm font-medium text-[#E5A93B]">404</p>
      <h1 className="mt-2 text-3xl font-bold text-[#F3F1EC]">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-[#9AA3B2]">
        The page you requested does not exist or has been moved.
      </p>
      <Link
        to={ROUTES.HOME}
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-[#E5A93B] px-5 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#EFB84F]"
      >
        Back to movies
      </Link>
    </section>
  );
}
