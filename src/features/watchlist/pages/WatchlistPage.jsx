import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../../shared/components/EmptyState.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Loader } from '../../../shared/components/Loader.jsx';
import { ROUTES, WATCHLIST_STATUS } from '../../../shared/utils/constants.js';
import { WatchlistGrid } from '../components/WatchlistGrid.jsx';
import { useWatchlist } from '../hooks/useWatchlist.js';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: WATCHLIST_STATUS.LISTED, label: 'Listed' },
  { id: WATCHLIST_STATUS.WATCHED, label: 'Watched' },
];

export function WatchlistPage() {
  const { items, isLoading, error, refetch, updateItemStatus, removeItem } =
    useWatchlist();
  const [activeTab, setActiveTab] = useState('all');

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return items;
    return items.filter(
      (entry) => (entry.status || WATCHLIST_STATUS.LISTED) === activeTab
    );
  }, [items, activeTab]);

  return (
    <section>
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary">Watchlist</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Keep track of films to watch next and mark what you have seen.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface p-1">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8">
        {isLoading ? (
          <Loader label="Loading your watchlist…" />
        ) : error ? (
          <ErrorMessage
            title="Could not load watchlist"
            message={error}
            onRetry={refetch}
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title="Your watchlist is empty"
            description="Browse the catalog and save films you want to see later."
            action={
              <Link
                to={ROUTES.HOME}
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Explore movies
              </Link>
            }
          />
        ) : (
          <WatchlistGrid
            items={filteredItems}
            onUpdateStatus={updateItemStatus}
            onRemove={removeItem}
          />
        )}
      </div>
    </section>
  );
}
