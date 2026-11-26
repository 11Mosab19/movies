import { Link, Outlet } from 'react-router-dom';
import { APP_NAME, ROUTES } from '../shared/utils/constants.js';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0F1115] text-[#F3F1EC]">
      <header className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-2.5 text-lg font-bold text-[#F3F1EC]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5A93B] text-[#0F1115]">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M7 5v14M17 5v14" />
            </svg>
          </span>
          <span>{APP_NAME}</span>
        </Link>

        <Link
          to={ROUTES.HOME}
          className="text-sm font-medium text-[#9AA3B2] transition-colors hover:text-[#F3F1EC]"
        >
          Browse movies
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-[#262B36] bg-[#171A21] p-6 sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
