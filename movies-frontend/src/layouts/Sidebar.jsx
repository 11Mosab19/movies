import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { resolveMovieCategory } from '../features/movies/hooks/moviesQuery.js';
import { MOVIE_CATEGORIES, ROUTES } from '../shared/utils/constants.js';
import { BrandMark } from './BrandMark.jsx';

const NAV_GROUPS = [
  {
    id: 'discover',
    label: 'DISCOVER',
    items: [
      { to: ROUTES.HOME, label: 'Home', icon: 'home' },
      { to: ROUTES.MOVIES, label: 'Explore', icon: 'explore' },
      {
        to: ROUTES.MOVIES_POPULAR,
        label: 'Popular Movies',
        icon: 'popular',
      },
      {
        to: ROUTES.MOVIES_TOP_RATED,
        label: 'Top Rated',
        icon: 'topRated',
      },
      {
        to: ROUTES.MOVIES_UPCOMING,
        label: 'Upcoming',
        icon: 'upcoming',
      },
      { to: ROUTES.ACTORS, label: 'Actors', icon: 'users' },
    ],
  },
  {
    id: 'library',
    label: 'YOUR LIBRARY',
    items: [
      { to: ROUTES.WATCHLIST, label: 'Watchlist', icon: 'watchlist' },
      { to: ROUTES.MY_REVIEWS, label: 'My Reviews', icon: 'myReviews' },
    ],
  },
  {
    id: 'account',
    label: 'ACCOUNT',
    items: [{ to: ROUTES.PROFILE, label: 'Profile', icon: 'profile' }],
  },
];

function isNavItemActive(item, pathname) {
  if (item.to === ROUTES.HOME) {
    return pathname === ROUTES.HOME;
  }

  if (item.to === ROUTES.MOVIES) {
    const isSectionRoute =
      pathname === ROUTES.MOVIES_POPULAR ||
      pathname.startsWith(`${ROUTES.MOVIES_POPULAR}/`) ||
      pathname === ROUTES.MOVIES_TOP_RATED ||
      pathname.startsWith(`${ROUTES.MOVIES_TOP_RATED}/`) ||
      pathname === ROUTES.MOVIES_UPCOMING ||
      pathname.startsWith(`${ROUTES.MOVIES_UPCOMING}/`);

    return (
      (pathname === ROUTES.MOVIES || pathname.startsWith(`${ROUTES.MOVIES}/`)) &&
      !isSectionRoute
    );
  }

  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function SidebarIcon({ name, className = 'h-5 w-5 shrink-0' }) {
  switch (name) {
    case 'home':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
      );
    case 'explore':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M2 12h20M2 8h5M17 8h5M2 16h5M17 16h5" />
        </svg>
      );
    case 'popular':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
        </svg>
      );
    case 'topRated':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
        </svg>
      );
    case 'upcoming':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case 'users':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'myReviews':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'watchlist':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'profile':
    default:
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      );
  }
}

function SidebarNav({ compact = false, onNavigate, ariaLabel }) {
  const { pathname } = useLocation();
  const isCategoryRoute = pathname.startsWith('/movies/category/');
  const activeCategory = isCategoryRoute
    ? resolveMovieCategory(pathname.slice('/movies/category/'.length))
    : null;

  const [isCategoriesOpen, setIsCategoriesOpen] = useState(isCategoryRoute);
  const [prevCategoryRoute, setPrevCategoryRoute] = useState(isCategoryRoute);
  if (isCategoryRoute !== prevCategoryRoute) {
    setPrevCategoryRoute(isCategoryRoute);
    if (isCategoryRoute) {
      setIsCategoriesOpen(true);
    }
  }

  return (
    <nav
      className="flex flex-1 flex-col overflow-y-auto px-2.5 py-4"
      aria-label={ariaLabel}
    >
      {NAV_GROUPS.map((group, groupIndex) => (
        <div
          key={group.id}
          role="group"
          aria-label={group.label}
          className={
            groupIndex > 0
              ? 'mt-3 border-t border-border-subtle pt-3'
              : undefined
          }
        >
          {!compact && (
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {group.label}
            </p>
          )}
          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const active = isNavItemActive(item, pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-label={compact ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  title={compact ? item.label : undefined}
                  className={`group relative flex items-center rounded-lg text-sm font-medium transition-colors ${
                    compact ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                  } ${
                    active
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                  }`}
                >
                  <SidebarIcon name={item.icon} />
                  {compact ? (
                    <>
                      <span className="sr-only">{item.label}</span>
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary opacity-0 shadow-md transition-opacity group-hover:block group-hover:opacity-100 group-focus-visible:block group-focus-visible:opacity-100"
                      >
                        {item.label}
                      </span>
                    </>
                  ) : (
                    <span className="truncate">{item.label}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}

      {!compact && (
        <div className="mt-3 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={() => setIsCategoriesOpen((prev) => !prev)}
            aria-expanded={isCategoriesOpen}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink-primary"
          >
            <span>Categories</span>
            <svg
              className={`h-3.5 w-3.5 transition-transform ${
                isCategoriesOpen ? 'rotate-180' : ''
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {isCategoriesOpen && (
            <div className="mt-1 flex flex-col gap-0.5 pl-1">
              {MOVIE_CATEGORIES.map((category) => {
                const isCategoryActive = activeCategory === category;
                const categoryHref = ROUTES.movieCategory(category);
                return (
                  <Link
                    key={category}
                    to={categoryHref}
                    onClick={onNavigate}
                    aria-current={isCategoryActive ? 'page' : undefined}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isCategoryActive
                        ? 'bg-primary text-on-primary'
                        : 'text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                    }`}
                  >
                    {category}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

export function Sidebar({
  isCollapsed = false,
  onToggleCollapse = () => {},
  isMobileOpen = false,
  onCloseMobile = () => {},
}) {
  useEffect(() => {
    if (!isMobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        aria-label="Primary sidebar"
        data-collapsed={isCollapsed ? 'true' : 'false'}
        className={`sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-border-subtle bg-surface transition-[width] duration-200 md:flex ${
          isCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-border-subtle px-3 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <BrandMark compact={isCollapsed} />
          {!isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              aria-expanded="true"
              title="Collapse sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-primary-hover hover:text-on-primary"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          )}
        </div>

        <SidebarNav compact={isCollapsed} ariaLabel="Main navigation" />

        {isCollapsed && (
          <div className="shrink-0 border-t border-border-subtle p-2.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              aria-expanded="false"
              title="Expand sidebar"
              className="flex h-10 w-full items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-primary-hover hover:text-on-primary"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        )}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" id="mobile-sidebar">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 flex h-full w-64 max-w-[80vw] flex-col border-r border-border-subtle bg-surface shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border-subtle px-4">
              <BrandMark onClick={onCloseMobile} />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-primary-hover hover:text-on-primary"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <SidebarNav
              compact={false}
              onNavigate={onCloseMobile}
              ariaLabel="Mobile navigation"
            />
          </aside>
        </div>
      )}
    </>
  );
}
