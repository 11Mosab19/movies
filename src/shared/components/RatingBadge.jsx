import { formatRating } from '../utils/formatters.js';

export function RatingBadge({ rating, allowZero = false, className = '' }) {
  const formatted = formatRating(rating, { allowZero });

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border border-[#262B36] bg-[#0F1115]/90 px-2 py-0.5 text-xs font-semibold text-[#F3F1EC] ${className}`}
    >
      <svg
        className="h-3.5 w-3.5 text-[#E5A93B]"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
      </svg>
      <span>{formatted}</span>
    </span>
  );
}
