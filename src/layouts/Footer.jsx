import { APP_NAME } from '../shared/utils/constants.js';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t border-[#262B36] bg-[#0F1115]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#9AA3B2] sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          <span className="font-semibold text-[#F3F1EC]">{APP_NAME}</span> — Track films, save your watchlist, and share reviews.
        </p>
        <p>
          &copy; {CURRENT_YEAR} {APP_NAME}
        </p>
      </div>
    </footer>
  );
}
