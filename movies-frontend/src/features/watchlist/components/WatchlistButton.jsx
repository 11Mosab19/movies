import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { useAuth } from '../../auth/hooks/useAuth.js';

export function WatchlistButton({
  movieId,
  isSaved = false,
  onToggle,
  size = 'md',
}) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isPending, setIsPending] = useState(false);

  const handleClick = async () => {
    if (!isAuthenticated) {
      navigate(ROUTES.LOGIN, {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    if (!onToggle || !movieId) return;

    setIsPending(true);
    try {
      await onToggle(movieId);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button
      variant={isSaved ? 'secondary' : 'primary'}
      size={size}
      isLoading={isPending}
      onClick={handleClick}
      aria-pressed={isSaved}
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill={isSaved ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
      <span>{isSaved ? 'In watchlist' : 'Add to watchlist'}</span>
    </Button>
  );
}
