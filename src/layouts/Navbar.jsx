import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth.js';
import { Button } from '../shared/components/Button.jsx';
import { APP_NAME, ROUTES } from '../shared/utils/constants.js';
import { getInitials } from '../shared/utils/formatters.js';

function getNavLinkClass({ isActive }) {
  return `text-sm font-medium transition-colors ${
    isActive ? 'text-[#E5A93B]' : 'text-[#9AA3B2] hover:text-[#F3F1EC]'
  }`;
}

export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.full_name || user?.name;

  const handleLogout = async () => {
    await logout();
    setIsMenuOpen(false);
    navigate(ROUTES.HOME);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#262B36] bg-[#0F1115]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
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

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            <NavLink to={ROUTES.HOME} end className={getNavLinkClass}>
              Movies
            </NavLink>
            <NavLink to={ROUTES.WATCHLIST} className={getNavLinkClass}>
              Watchlist
            </NavLink>
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <NavLink
                to={ROUTES.PROFILE}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-[#E5A93B]/60 bg-[#171A21] text-[#F3F1EC]'
                      : 'border-[#262B36] bg-[#171A21] text-[#9AA3B2] hover:border-[#3A4152] hover:text-[#F3F1EC]'
                  }`
                }
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E5A93B]/20 text-xs font-semibold text-[#E5A93B]">
                  {getInitials(displayName)}
                </span>
                <span>{displayName || 'Profile'}</span>
              </NavLink>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link
                to={ROUTES.LOGIN}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#9AA3B2] transition-colors hover:text-[#F3F1EC]"
              >
                Sign in
              </Link>
              <Link
                to={ROUTES.REGISTER}
                className="inline-flex h-9 items-center rounded-lg bg-[#E5A93B] px-4 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#EFB84F]"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-lg border border-[#262B36] p-2 text-[#9AA3B2] hover:text-[#F3F1EC] md:hidden"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-nav"
          aria-label="Toggle navigation menu"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            {isMenuOpen ? (
              <path d="M18 6 6 18M6 6l12 12" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {isMenuOpen && (
        <div
          id="mobile-nav"
          className="border-t border-[#262B36] bg-[#171A21] px-4 py-4 md:hidden"
        >
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            <NavLink
              to={ROUTES.HOME}
              end
              className={getNavLinkClass}
              onClick={() => setIsMenuOpen(false)}
            >
              Movies
            </NavLink>
            <NavLink
              to={ROUTES.WATCHLIST}
              className={getNavLinkClass}
              onClick={() => setIsMenuOpen(false)}
            >
              Watchlist
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink
                  to={ROUTES.PROFILE}
                  className={getNavLinkClass}
                  onClick={() => setIsMenuOpen(false)}
                >
                  Profile ({displayName || 'Account'})
                </NavLink>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-1 justify-start"
                  onClick={handleLogout}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <div className="mt-2 flex gap-2 border-t border-[#262B36] pt-3">
                <Link
                  to={ROUTES.LOGIN}
                  onClick={() => setIsMenuOpen(false)}
                  className="flex-1 rounded-lg border border-[#262B36] py-2 text-center text-sm font-medium text-[#F3F1EC]"
                >
                  Sign in
                </Link>
                <Link
                  to={ROUTES.REGISTER}
                  onClick={() => setIsMenuOpen(false)}
                  className="flex-1 rounded-lg bg-[#E5A93B] py-2 text-center text-sm font-semibold text-[#0F1115]"
                >
                  Create account
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
