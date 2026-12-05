import { Link } from 'react-router-dom';
import { APP_NAME, ROUTES } from '../shared/utils/constants.js';

export function BrandMark({ compact = false, to = ROUTES.HOME, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={APP_NAME}
      title={compact ? APP_NAME : undefined}
      className={`inline-flex items-center gap-2.5 text-lg font-bold text-ink-primary transition-colors hover:opacity-90 ${
        compact ? 'justify-center' : ''
      }`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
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
      {!compact && <span className="truncate">{APP_NAME}</span>}
    </Link>
  );
}
