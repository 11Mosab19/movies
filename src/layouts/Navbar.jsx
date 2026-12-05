import { useCallback } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogoutConfirmModal } from '../features/auth/components/LogoutConfirmModal.jsx';
import { useAuth } from '../features/auth/hooks/useAuth.js';
import { useLogoutConfirmation } from '../features/auth/hooks/useLogoutConfirmation.js';
import { Button } from '../shared/components/Button.jsx';
import { ThemeToggle } from '../shared/components/ThemeToggle.jsx';
import { ROUTES } from '../shared/utils/constants.js';
import { getInitials } from '../shared/utils/formatters.js';
import { BrandMark } from './BrandMark.jsx';

export function Navbar({ isMobileMenuOpen = false, onOpenMobileMenu = () => {} }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.full_name || user?.name;

  const handleNavigateHome = useCallback(() => {
    navigate(ROUTES.HOME, { replace: true });
  }, [navigate]);

  const {
    isOpen: isLogoutModalOpen,
    isLoggingOut,
    error: logoutError,
    openDialog: handleOpenLogoutModal,
    closeDialog: handleCloseLogoutModal,
    confirmLogout: handleConfirmLogout,
  } = useLogoutConfirmation({
    logout,
    onSuccess: handleNavigateHome,
  });

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-muted transition-colors hover:bg-primary-hover hover:text-on-primary md:hidden"
              onClick={onOpenMobileMenu}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-sidebar"
              aria-label="Open navigation menu"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <div className="md:hidden">
              <BrandMark />
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeToggle />

            {isAuthenticated ? (
              <>
                <NavLink
                  to={ROUTES.PROFILE}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
                      isActive
                        ? 'border-primary bg-surface text-ink-primary'
                        : 'border-border-subtle bg-surface text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                    }`
                  }
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-on-primary">
                    {getInitials(displayName)}
                  </span>
                  <span className="hidden max-w-36 truncate sm:inline">
                    {displayName || 'Profile'}
                  </span>
                </NavLink>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleOpenLogoutModal}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to={ROUTES.LOGIN}
                  className="rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink-primary sm:px-3"
                >
                  Sign in
                </Link>
                <Link
                  to={ROUTES.REGISTER}
                  className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover sm:px-4"
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={handleCloseLogoutModal}
        onConfirm={handleConfirmLogout}
        isLoading={isLoggingOut}
        error={logoutError}
      />
    </>
  );
}
