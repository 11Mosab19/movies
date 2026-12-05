import { Link, Outlet } from 'react-router-dom';
import { ThemeToggle } from '../shared/components/ThemeToggle.jsx';
import { ROUTES } from '../shared/utils/constants.js';
import { BrandMark } from './BrandMark.jsx';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <header className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <BrandMark />

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            to={ROUTES.HOME}
            className="text-sm font-medium text-ink-muted transition-colors hover:text-ink-primary"
          >
            Browse movies
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
