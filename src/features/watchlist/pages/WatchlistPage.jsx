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
  { id: WATCHLIST_STATUS.WANT_TO_WATCH, label: 'Want to watch' },
  { id: WATCHLIST_STATUS.WATCHED, label: 'Watched' },
];

export function WatchlistPage() {
  const { items, isLoading, error, refetch, updateItemStatus, removeItem } =
    useWatchlist();
  const [activeTab, setActiveTab] = useState('all');

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return items;
    return items.filter(
      (entry) =>
        (entry.status || WATCHLIST_STATUS.WANT_TO_WATCH) === activeTab
    );
  }, [items, activeTab]);

  return (
    <section>
      <div className="flex flex-col justify-between gap-4 border-b border-[#262B36] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-[#F3F1EC]">Watchlist</h1>
          <p className="mt-1.5 text-sm text-[#9AA3B2]">
            Keep track of films to watch next and mark what you have seen.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#262B36] bg-[#171A21] p-1">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#E5A93B] text-[#0F1115]'
                    : 'text-[#9AA3B2] hover:text-[#F3F1EC]'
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
                className="inline-flex h-10 items-center rounded-lg bg-[#E5A93B] px-4 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#EFB84F]"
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
