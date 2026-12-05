import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { useDebounce } from '../../../shared/hooks/useDebounce.js';
import { ROUTES } from '../../../shared/utils/constants.js';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { actorsApi } from '../../actors/api/actorsApi.js';
import {
  MOVIE_ACTOR_ROLES,
  MOVIE_ACTOR_ROLE_OPTIONS,
  normalizeActorId,
  normalizeActorRole,
} from '../utils/movieCast.js';

export function MovieDetailsCastSection({
  actors = [],
  isAdmin = false,
  isMutatingCast = false,
  castError = '',
  onClearCastError = null,
  onAddCastMember = null,
  onUpdateCastMember = null,
  onRemoveCastMember = null,
  initialSearchResults = [],
  searchActors = actorsApi.getActors,
}) {
  const actorList = useMemo(
    () => (Array.isArray(actors) ? actors : []),
    [actors]
  );

  const searchInputId = useId();
  const addRoleId = useId();
  const addCharId = useId();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [searchResults, setSearchResults] = useState(initialSearchResults);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchNonce, setSearchNonce] = useState(0);

  const [selectedActor, setSelectedActor] = useState(null);
  const [newRole, setNewRole] = useState(MOVIE_ACTOR_ROLES.STAR);
  const [newCharacterName, setNewCharacterName] = useState('');
  const [localError, setLocalError] = useState('');

  const [editingActorId, setEditingActorId] = useState(null);
  const [editRole, setEditRole] = useState(MOVIE_ACTOR_ROLES.STAR);
  const [editCharacterName, setEditCharacterName] = useState('');

  const [confirmRemoveActorId, setConfirmRemoveActorId] = useState(null);

  const existingActorIds = useMemo(() => {
    const ids = new Set();
    for (const actor of actorList) {
      const id = normalizeActorId(actor?.actor_id);
      if (id !== null) ids.add(id);
    }
    return ids;
  }, [actorList]);

  useEffect(() => {
    if (!isAdmin || !isAddOpen || typeof searchActors !== 'function') {
      return undefined;
    }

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
        setSearchResults(Array.isArray(list) ? list : []);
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
  }, [isAdmin, isAddOpen, debouncedQuery, searchActors, searchNonce]);

  if (!isAdmin && actorList.length === 0) {
    return null;
  }

  const clearInlineErrors = () => {
    setLocalError('');
    if (typeof onClearCastError === 'function') {
      onClearCastError();
    }
  };

  const handleToggleAdd = () => {
    clearInlineErrors();
    setEditingActorId(null);
    setConfirmRemoveActorId(null);
    setIsAddOpen((prev) => {
      if (prev) {
        setSelectedActor(null);
        setSearchQuery('');
        setNewRole(MOVIE_ACTOR_ROLES.STAR);
        setNewCharacterName('');
      }
      return !prev;
    });
  };

  const handleSubmitAdd = async (event) => {
    event.preventDefault();
    if (!onAddCastMember || isMutatingCast) return;
    clearInlineErrors();

    const actorId = normalizeActorId(selectedActor?.id ?? selectedActor?.actor_id);
    if (actorId === null) {
      setLocalError('Select an actor from the search results first.');
      return;
    }
    if (existingActorIds.has(actorId)) {
      setLocalError('This actor is already in the movie cast.');
      return;
    }

    const role = normalizeActorRole(newRole);
    if (role !== MOVIE_ACTOR_ROLES.STAR && role !== MOVIE_ACTOR_ROLES.GUEST) {
      setLocalError('Role must be "star" or "guest".');
      return;
    }

    try {
      await onAddCastMember({
        actor_id: actorId,
        role,
        character_name: newCharacterName.trim(),
      });
      setSelectedActor(null);
      setSearchQuery('');
      setNewRole(MOVIE_ACTOR_ROLES.STAR);
      setNewCharacterName('');
      setIsAddOpen(false);
    } catch {
      // Parent error banner captures backend failure while keeping inputs intact.
    }
  };

  const handleStartEdit = (actor) => {
    clearInlineErrors();
    setIsAddOpen(false);
    setConfirmRemoveActorId(null);
    setEditingActorId(normalizeActorId(actor.actor_id));
    setEditRole(
      normalizeActorRole(actor.role) || MOVIE_ACTOR_ROLES.STAR
    );
    setEditCharacterName(actor.character_name ?? '');
  };

  const handleSaveEdit = async (actor) => {
    if (!onUpdateCastMember || isMutatingCast) return;
    clearInlineErrors();

    const actorId = normalizeActorId(actor.actor_id);
    const prevRole = normalizeActorRole(actor.role);
    const nextRole = normalizeActorRole(editRole);
    const prevChar = (actor.character_name ?? '').trim();
    const nextChar = editCharacterName.trim();

    if (
      nextRole !== MOVIE_ACTOR_ROLES.STAR &&
      nextRole !== MOVIE_ACTOR_ROLES.GUEST
    ) {
      setLocalError('Role must be "star" or "guest".');
      return;
    }

    const patchPayload = {};
    if (nextRole !== prevRole) {
      patchPayload.role = nextRole;
    }
    if (nextChar !== prevChar) {
      patchPayload.character_name = nextChar;
    }

    if (Object.keys(patchPayload).length === 0) {
      setLocalError('Make a change to role or character name before saving.');
      return;
    }

    try {
      await onUpdateCastMember(actorId, patchPayload);
      setEditingActorId(null);
    } catch {
      // Parent error state shows API error and keeps inline inputs intact.
    }
  };

  const handleConfirmRemove = async (actorId) => {
    if (!onRemoveCastMember || isMutatingCast) return;
    clearInlineErrors();
    try {
      await onRemoveCastMember(actorId);
      setConfirmRemoveActorId(null);
    } catch {
      // Error surfaced via castError banner.
    }
  };

  const visibleCastError = localError || castError;

  return (
    <section aria-label="Movie cast">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink-primary">
          Cast {actorList.length > 0 ? `(${actorList.length})` : ''}
        </h2>

        {isAdmin && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleToggleAdd}
            disabled={isMutatingCast}
          >
            {isAddOpen ? 'Close add actor' : 'Add cast member'}
          </Button>
        )}
      </div>

      {visibleCastError && (
        <div className="mt-2.5">
          <ErrorMessage
            title="Could not update cast"
            message={visibleCastError}
          />
        </div>
      )}

      {isAdmin && isAddOpen && (
        <form
          onSubmit={handleSubmitAdd}
          className="mt-3 flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-elevated/40 p-3.5"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={searchInputId}
              className="text-xs font-medium text-ink-primary"
            >
              Search actor to link
            </label>
            <input
              id={searchInputId}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search actors by name…"
              disabled={isMutatingCast}
              className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-3 text-sm text-ink-primary placeholder:text-ink-muted transition-colors hover:border-primary focus:border-primary focus:outline-none"
            />
          </div>

          {searchError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger-ink">
              <span>{searchError}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSearchNonce((n) => n + 1)}
              >
                Retry search
              </Button>
            </div>
          ) : isSearching ? (
            <p className="text-xs text-ink-muted" aria-live="polite">
              Searching actors…
            </p>
          ) : searchResults.length === 0 ? (
            <p className="text-xs text-ink-muted">
              {debouncedQuery.trim()
                ? `No actors matched "${debouncedQuery.trim()}".`
                : 'No actors available yet.'}
            </p>
          ) : (
            <ul className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
              {searchResults.map((candidate) => {
                const candidateId = normalizeActorId(
                  candidate?.id ?? candidate?.actor_id
                );
                const alreadyInCast =
                  candidateId !== null && existingActorIds.has(candidateId);
                const isSelected =
                  candidateId !== null &&
                  normalizeActorId(selectedActor?.id ?? selectedActor?.actor_id) ===
                    candidateId;

                return (
                  <li
                    key={candidateId ?? candidate?.name}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                      isSelected
                        ? 'border-primary bg-surface'
                        : 'border-border-subtle bg-surface'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <MediaImage
                        src={candidate?.image_url}
                        alt={candidate?.name || 'Actor'}
                        variant="actor"
                        className="h-7 w-7 shrink-0 rounded-full border border-border-subtle"
                      />
                      <span className="truncate text-xs font-medium text-ink-primary">
                        {candidate?.name}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant={isSelected ? 'primary' : 'secondary'}
                      size="sm"
                      disabled={isMutatingCast || alreadyInCast}
                      onClick={() => {
                        clearInlineErrors();
                        setSelectedActor(candidate);
                      }}
                    >
                      {alreadyInCast
                        ? 'In cast'
                        : isSelected
                          ? 'Selected'
                          : 'Select'}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          {selectedActor && (
            <div className="grid grid-cols-1 gap-2.5 border-t border-border-subtle pt-3 sm:grid-cols-[140px_1fr]">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={addRoleId}
                  className="text-[11px] font-medium text-ink-muted"
                >
                  Role
                </label>
                <select
                  id={addRoleId}
                  value={newRole}
                  onChange={(event) => setNewRole(event.target.value)}
                  disabled={isMutatingCast}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-2.5 text-xs text-ink-primary focus:border-primary focus:outline-none"
                >
                  {MOVIE_ACTOR_ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={addCharId}
                  className="text-[11px] font-medium text-ink-muted"
                >
                  Character name (optional)
                </label>
                <input
                  id={addCharId}
                  type="text"
                  value={newCharacterName}
                  onChange={(event) => setNewCharacterName(event.target.value)}
                  placeholder="e.g. Dom Cobb"
                  disabled={isMutatingCast}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-surface-input px-2.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleToggleAdd}
              disabled={isMutatingCast}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!selectedActor || isMutatingCast}
              isLoading={isMutatingCast}
            >
              Add to movie
            </Button>
          </div>
        </form>
      )}

      {actorList.length === 0 ? (
        <p className="mt-2.5 rounded-lg border border-dashed border-border-subtle bg-surface px-4 py-4 text-xs text-ink-muted">
          No cast members assigned to this movie yet.
        </p>
      ) : (
        <ul className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {actorList.map((actor) => {
            const actorId = normalizeActorId(actor.actor_id);
            const hasActorId = actorId !== null;
            const isEditing = isAdmin && hasActorId && editingActorId === actorId;
            const isConfirmingRemove =
              isAdmin && hasActorId && confirmRemoveActorId === actorId;

            const identity = (
              <>
                <MediaImage
                  src={actor.image_url}
                  alt={actor.name || 'Actor'}
                  variant="actor"
                  className="h-12 w-12 shrink-0 rounded-full border border-border-subtle"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-primary group-hover:underline underline-offset-4">
                    {actor.name}
                  </p>
                  {(actor.character_name || actor.role) && (
                    <p className="truncate text-xs text-ink-muted">
                      {[actor.character_name, actor.role]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  )}
                </div>
              </>
            );

            return (
              <li
                key={actor.actor_id ?? actor.name}
                className="flex flex-col gap-2.5 rounded-lg border border-border-subtle bg-surface p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  {hasActorId ? (
                    <Link
                      to={ROUTES.actorDetails(actor.actor_id)}
                      className="group flex min-w-0 flex-1 items-center gap-3 rounded-md transition-colors hover:text-ink-primary"
                    >
                      {identity}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {identity}
                    </div>
                  )}

                  {isAdmin && hasActorId && (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isMutatingCast}
                        onClick={() => handleStartEdit(actor)}
                        aria-label={`Edit cast credit for ${actor.name || 'actor'}`}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isMutatingCast}
                        onClick={() => {
                          clearInlineErrors();
                          setEditingActorId(null);
                          setIsAddOpen(false);
                          setConfirmRemoveActorId(actorId);
                        }}
                        aria-label={`Remove ${actor.name || 'actor'} from movie`}
                        className="text-danger-ink hover:bg-danger/10 hover:text-danger-ink"
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="flex flex-col gap-2 border-t border-border-subtle pt-2.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[115px_1fr]">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`detail-role-${actorId}`}
                          className="text-[11px] font-medium text-ink-muted"
                        >
                          Role
                        </label>
                        <select
                          id={`detail-role-${actorId}`}
                          value={editRole}
                          onChange={(event) => setEditRole(event.target.value)}
                          disabled={isMutatingCast}
                          className="h-8 w-full rounded-lg border border-border-subtle bg-surface-input px-2 text-xs text-ink-primary focus:border-primary focus:outline-none"
                        >
                          {MOVIE_ACTOR_ROLE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`detail-char-${actorId}`}
                          className="text-[11px] font-medium text-ink-muted"
                        >
                          Character name
                        </label>
                        <input
                          id={`detail-char-${actorId}`}
                          type="text"
                          value={editCharacterName}
                          onChange={(event) =>
                            setEditCharacterName(event.target.value)
                          }
                          placeholder="Leave empty to clear"
                          disabled={isMutatingCast}
                          className="h-8 w-full rounded-lg border border-border-subtle bg-surface-input px-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isMutatingCast}
                        onClick={() => {
                          clearInlineErrors();
                          setEditingActorId(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={isMutatingCast}
                        onClick={() => handleSaveEdit(actor)}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                )}

                {isConfirmingRemove && (
                  <div className="flex flex-col gap-2 rounded-lg border border-danger/35 bg-danger/10 p-2.5">
                    <p className="text-xs leading-relaxed text-ink-primary">
                      Remove <span className="font-semibold">{actor.name}</span>{' '}
                      from this movie? The actor profile itself will stay in the
                      catalog.
                    </p>
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isMutatingCast}
                        onClick={() => {
                          clearInlineErrors();
                          setConfirmRemoveActorId(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        isLoading={isMutatingCast}
                        onClick={() => handleConfirmRemove(actorId)}
                      >
                        Confirm remove
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
