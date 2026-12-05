import { Button } from '../../../shared/components/Button.jsx';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { ActorCard } from './ActorCard.jsx';

export function ActorGrid({
  actors = [],
  isLoading = false,
  error = '',
  onRetry = null,
  hasActiveSearch = false,
  onClearSearch = null,
}) {
  const hasActors = Array.isArray(actors) && actors.length > 0;

  if (isLoading && !hasActors) {
    return (
      <div
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        aria-label="Loading actors"
      >
        {Array.from({ length: 10 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse overflow-hidden rounded-xl border border-border-subtle bg-surface"
          >
            <div className="aspect-square w-full bg-surface-elevated" />
            <div className="p-3.5">
              <div className="h-4 w-3/4 rounded bg-surface-elevated" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <ErrorMessage
        title="Could not load actors"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (!hasActors) {
    return (
      <EmptyState
        title="No actors found"
        description={
          hasActiveSearch
            ? 'No actors match your search query.'
            : 'No actors are cataloged yet.'
        }
        action={
          hasActiveSearch && onClearSearch ? (
            <Button variant="secondary" size="sm" onClick={onClearSearch}>
              Clear search
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <div
      aria-busy={isLoading}
      className={`grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${
        isLoading ? 'opacity-60' : 'opacity-100'
      }`}
    >
      {actors.map((actor) => (
        <ActorCard key={actor.id} actor={actor} />
      ))}
    </div>
  );
}
