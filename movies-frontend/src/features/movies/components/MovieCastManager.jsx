import { useEffect, useId, useMemo, useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { actorsApi } from '../../actors/api/actorsApi.js';
import {
  MOVIE_ACTOR_ROLE_OPTIONS,
  addActorToCastList,
  normalizeActorId,
  normalizeActorRole,
  removeActorFromCastList,
  updateCastMemberInList,
} from '../utils/movieCast.js';

export function MovieCastManager({
  cast = [],
  onChange,
  initialCast = [],
  disabled = false,
  fieldErrors = {},
  initialSearchResults = [],
  searchActors = actorsApi.getActors,
}) {
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);

  const [results, setResults] = useState(initialSearchResults);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchNonce, setSearchNonce] = useState(0);

  const normalizedCast = useMemo(
    () => (Array.isArray(cast) ? cast : []),
    [cast]
  );

  const initialByActorId = useMemo(() => {
    const map = new Map();
    for (const item of Array.isArray(initialCast) ? initialCast : []) {
      const id = normalizeActorId(item?.actor_id ?? item?.id);
      if (id !== null) map.set(id, item);
    }
    return map;
  }, [initialCast]);

  const selectedIds = useMemo(() => {
    const set = new Set();
    for (const member of normalizedCast) {
      const id = normalizeActorId(member?.actor_id);
      if (id !== null) set.add(id);
    }
    return set;
  }, [normalizedCast]);

  useEffect(() => {
    if (typeof searchActors !== 'function') return undefined;

    const controller = new AbortController();
    let isActive = true;

    async function loadActors() {
      setIsSearching(true);
      setSearchError('');
      try {
        const list = await searchActors(
          { name: debouncedQuery.trim() },
          { signal: controller.signal }
        );
        if (!isActive || controller.signal.aborted) return;
        setResults(Array.isArray(list) ? list : []);
      } catch (err) {
        if (
          !isActive ||
          controller.signal.aborted ||
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'CanceledError'
        ) {
          return;
        }
        setSearchError(
          extractErrorMessage(err, 'Could not search actors right now.')
        );
      } finally {
        if (isActive && !controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }

    loadActors();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedQuery, searchActors, searchNonce]);

  const handleAddActor = (actor) => {
    if (disabled || typeof onChange !== 'function') return;
    onChange(addActorToCastList(normalizedCast, actor));
  };

  const handleRoleChange = (actorId, nextRole) => {
    if (disabled || typeof onChange !== 'function') return;
    onChange(
      updateCastMemberInList(normalizedCast, actorId, { role: nextRole })
    );
  };

  const handleCharacterChange = (actorId, nextCharacter) => {
    if (disabled || typeof onChange !== 'function') return;
    onChange(
      updateCastMemberInList(normalizedCast, actorId, {
        character_name: nextCharacter,
      })
    );
  };

  const handleRemoveActor = (actorId) => {
    if (disabled || typeof onChange !== 'function') return;
    onChange(removeActorFromCastList(normalizedCast, actorId));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={searchInputId}
          className="text-xs font-medium text-ink-primary"
        >
          Find actors to add
        </label>
        <div className="flex items-center gap-2">
          <input
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search actors by name…"
            disabled={disabled}
            className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-3 text-sm text-ink-primary placeholder:text-ink-muted transition-colors hover:border-primary focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          {searchQuery && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSearchQuery('')}
              disabled={disabled}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border-subtle bg-surface p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-ink-muted">
            {debouncedQuery.trim()
              ? `Matching actors for "${debouncedQuery.trim()}"`
              : 'Available actors'}
          </span>
          {isSearching && (
            <span className="text-[11px] text-ink-muted" aria-live="polite">
              Searching…
            </span>
          )}
        </div>

        {searchError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger-ink">
            <span>{searchError}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSearchNonce((n) => n + 1)}
              disabled={disabled || isSearching}
            >
              Retry search
            </Button>
          </div>
        ) : !isSearching && results.length === 0 ? (
          <p className="py-2 text-center text-xs text-ink-muted">
            {debouncedQuery.trim()
              ? `No actors found matching "${debouncedQuery.trim()}".`
              : 'No actors found in catalog yet.'}
          </p>
        ) : (
          <ul className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {results.map((actor) => {
              const actorId = normalizeActorId(actor?.id ?? actor?.actor_id);
              const isSelected = actorId !== null && selectedIds.has(actorId);
              return (
                <li
                  key={actorId ?? actor?.name}
                  className="flex items-center justify-between gap-2.5 rounded-md border border-border-subtle bg-surface-elevated/35 px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MediaImage
                      src={actor?.image_url}
                      alt={actor?.name || 'Actor'}
                      variant="actor"
                      className="h-8 w-8 shrink-0 rounded-full border border-border-subtle"
                    />
                    <span className="truncate text-xs font-medium text-ink-primary">
                      {actor?.name || 'Unnamed actor'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant={isSelected ? 'ghost' : 'secondary'}
                    size="sm"
                    disabled={disabled || isSelected || actorId === null}
                    onClick={() => handleAddActor(actor)}
                    className="shrink-0"
                  >
                    {isSelected ? 'Added' : 'Add'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-ink-primary">
            Selected cast ({normalizedCast.length})
          </h4>
        </div>

        {normalizedCast.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-subtle bg-surface px-3 py-3 text-center text-xs text-ink-muted">
            No actors assigned yet. Search above and click Add to link cast members.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {normalizedCast.map((member) => {
              const actorId = normalizeActorId(member.actor_id);
              const baseline = actorId !== null ? initialByActorId.get(actorId) : null;
              const isNew = initialByActorId.size > 0 && !baseline;
              const isModified =
                Boolean(baseline) &&
                (normalizeActorRole(member.role) !==
                  normalizeActorRole(baseline.role) ||
                  (member.character_name ?? '').trim() !==
                    (baseline.character_name ?? '').trim());
              const rowError = actorId !== null ? fieldErrors[actorId] : '';

              return (
                <li
                  key={actorId ?? member.name}
                  className="flex flex-col gap-2.5 rounded-lg border border-border-subtle bg-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MediaImage
                        src={member.image_url}
                        alt={member.name || 'Actor'}
                        variant="actor"
                        className="h-9 w-9 shrink-0 rounded-full border border-border-subtle"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-ink-primary">
                            {member.name || `Actor #${member.actor_id}`}
                          </p>
                          {isNew && (
                            <span className="rounded border border-success/40 bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success-ink">
                              New
                            </span>
                          )}
                          {isModified && (
                            <span className="rounded border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning-ink">
                              Updated
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled}
                      onClick={() => handleRemoveActor(member.actor_id)}
                      aria-label={`Remove ${member.name || 'actor'} from cast`}
                      className="text-danger-ink hover:bg-danger/10 hover:text-danger-ink"
                    >
                      Remove
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr]">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`cast-role-${actorId}`}
                        className="text-[11px] font-medium text-ink-muted"
                      >
                        Role
                      </label>
                      <select
                        id={`cast-role-${actorId}`}
                        value={member.role || ''}
                        onChange={(event) =>
                          handleRoleChange(member.actor_id, event.target.value)
                        }
                        disabled={disabled}
                        className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-2.5 text-xs text-ink-primary transition-colors hover:border-primary focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {!member.role && (
                          <option value="">Select role…</option>
                        )}
                        {MOVIE_ACTOR_ROLE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`cast-character-${actorId}`}
                        className="text-[11px] font-medium text-ink-muted"
                      >
                        Character name
                      </label>
                      <input
                        id={`cast-character-${actorId}`}
                        type="text"
                        value={member.character_name ?? ''}
                        onChange={(event) =>
                          handleCharacterChange(
                            member.actor_id,
                            event.target.value
                          )
                        }
                        placeholder="Optional character name (clear to remove)"
                        disabled={disabled}
                        className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-2.5 text-xs text-ink-primary placeholder:text-ink-muted transition-colors hover:border-primary focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {rowError && (
                    <p className="text-xs text-danger-ink" role="alert">
                      {rowError}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
