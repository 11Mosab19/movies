import { useId, useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { ImageUploadField } from '../../../shared/components/ImageUploadField.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  diffMovieCast,
  getInitialMovieCast,
  validateMovieCastList,
} from '../utils/movieCast.js';
import {
  applyMovieStatusChange,
  buildMoviePayload,
  buildMovieUpdateFields,
  getCategorySelectOptions,
  getInitialMovieFormValues,
  getReleaseDateConstraints,
  getStatusSelectOptions,
  validateMovieField,
  validateMovieForm,
} from '../utils/movieForm.js';
import { MovieCastManager } from './MovieCastManager.jsx';

function updateErrorsMap(prevErrors, field, errorMessage) {
  if (!errorMessage) {
    if (!prevErrors[field]) return prevErrors;
    const next = { ...prevErrors };
    delete next[field];
    return next;
  }
  if (prevErrors[field] === errorMessage) return prevErrors;
  return { ...prevErrors, [field]: errorMessage };
}

export function MovieForm({
  initialMovie = null,
  onSubmit,
  onCancel = null,
  isSubmitting = false,
  submitError = '',
  submitLabel,
  partialFailure = null,
  onRetryPartial = null,
  onFinishPartial = null,
  castInitialSearchResults = [],
  searchActors,
}) {
  const inRouter = useInRouterContext();
  const isEditMode = Boolean(initialMovie);
  const resolvedSubmitLabel =
    submitLabel || (isEditMode ? 'Save changes' : 'Add movie');

  const categoryId = useId();
  const statusId = useId();
  const storylineId = useId();

  const [values, setValues] = useState(() =>
    getInitialMovieFormValues(initialMovie)
  );
  const [selectedImage, setSelectedImage] = useState(null);
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [baselineCast] = useState(() => getInitialMovieCast(initialMovie));
  const [cast, setCast] = useState(() => getInitialMovieCast(initialMovie));
  const [castErrors, setCastErrors] = useState({});
  const [localError, setLocalError] = useState('');
  const submitLockRef = useRef(false);

  const initialHasReleaseDate = Boolean(
    getInitialMovieFormValues(initialMovie).release_date
  );
  const categoryOptions = getCategorySelectOptions(values.category);
  const statusOptions = getStatusSelectOptions(values.status);
  const dateConstraints = getReleaseDateConstraints(values.status);
  const normalizedStatus =
    typeof values.status === 'string'
      ? values.status.trim().toLowerCase()
      : '';
  const releaseDateHint =
    normalizedStatus === 'upcoming'
      ? 'Upcoming: select today or a future date.'
      : normalizedStatus === 'released'
        ? 'Released: select today or a past date.'
        : undefined;

  const handleFieldChange = (field, nextValue) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (touched[field]) {
      setFieldErrors((prev) =>
        updateErrorsMap(
          prev,
          field,
          validateMovieField(field, nextValue, {
            status: values.status,
            isEditMode,
            initialHasReleaseDate,
          })
        )
      );
    }
  };

  const handleFieldBlur = (field, currentValue) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
    setFieldErrors((prev) =>
      updateErrorsMap(
        prev,
        field,
        validateMovieField(field, currentValue, {
          status: values.status,
          isEditMode,
          initialHasReleaseDate,
        })
      )
    );
  };

  const handleStatusChange = (nextStatus) => {
    const nextState = applyMovieStatusChange({
      values,
      touched,
      errors: fieldErrors,
      nextStatus,
    });
    setValues(nextState.values);
    setTouched(nextState.touched);
    setFieldErrors(nextState.errors);
  };

  const handleImageChange = (file) => {
    setSelectedImage(file);
    setTouched((prev) => (prev.image ? prev : { ...prev, image: true }));
    setFieldErrors((prev) =>
      updateErrorsMap(
        prev,
        'image',
        validateMovieField('image', file, { isEditMode })
      )
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (partialFailure || submitLockRef.current || isSubmitting) return;

    setLocalError('');
    setTouched({
      title: true,
      story_line: true,
      producer_name: true,
      category: true,
      status: true,
      release_date: true,
      imdb_rating: true,
      image: true,
    });

    const { errors, isValid } = validateMovieForm(values, {
      isEditMode,
      selectedImage,
      initialHasReleaseDate,
    });
    const castValidation = validateMovieCastList(cast);
    setFieldErrors(errors);
    setCastErrors(castValidation.errorsByActorId);

    if (!isValid || !castValidation.isValid) {
      if (!castValidation.isValid && castValidation.firstError) {
        setLocalError(castValidation.firstError);
      }
      return;
    }

    const castDiff = diffMovieCast(baselineCast, cast);
    let hasMovieChanges = true;

    if (isEditMode) {
      const changedFields = buildMovieUpdateFields(
        values,
        selectedImage,
        initialMovie
      );
      hasMovieChanges = Object.keys(changedFields).length > 0;
      if (!hasMovieChanges && !castDiff.hasChanges) {
        setLocalError(
          'Make at least one movie or cast change, or select a new poster image before saving.'
        );
        return;
      }
    }

    submitLockRef.current = true;
    try {
      const payload = buildMoviePayload(values, selectedImage, initialMovie);
      await onSubmit(payload, {
        formData: payload,
        hasMovieChanges,
        title: values.title.trim(),
        selectedActors: cast,
        initialCast: baselineCast,
        castDiff,
      });
    } catch (err) {
      setLocalError(
        err?.userMessage ||
          err?.message ||
          (isEditMode
            ? 'Could not update movie.'
            : 'Could not create movie.')
      );
    } finally {
      submitLockRef.current = false;
    }
  };

  const visibleError = submitError || localError;

  if (partialFailure) {
    const isCreatePartial = partialFailure.mode !== 'edit';
    const failedItems = isCreatePartial
      ? partialFailure.failedActors ?? []
      : partialFailure.failedOperations ?? [];
    const linkedCount = Array.isArray(partialFailure.linkedActors)
      ? partialFailure.linkedActors.length
      : 0;

    return (
      <div className="flex flex-col gap-4">
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning-ink"
        >
          <p className="font-semibold text-ink-primary">
            {isCreatePartial
              ? 'Movie saved, but some cast members could not be linked'
              : 'Some cast changes could not be saved'}
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {isCreatePartial
              ? `"${partialFailure.title || 'This movie'}" has already been saved. Retrying will only attempt the failed actor links below and will not create a duplicate movie.`
              : 'Any movie field edits and already completed cast updates have been saved. Retrying will only re-run the failed cast updates below.'}
          </p>
          {isCreatePartial && linkedCount > 0 && (
            <p className="text-xs text-success-ink">
              Linked successfully:{' '}
              {partialFailure.linkedActors
                .map((actor) => actor.name || `Actor #${actor.actor_id}`)
                .join(', ')}
            </p>
          )}
        </div>

        {visibleError && (
          <ErrorMessage
            title="Retry cast update failed"
            message={visibleError}
          />
        )}

        {failedItems.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Failed cast operations ({failedItems.length})
            </h3>
            <ul className="flex flex-col gap-2">
              {failedItems.map((item, idx) => {
                const actionPrefix =
                  item.type === 'remove'
                    ? 'Remove '
                    : item.type === 'update'
                      ? 'Update '
                      : item.type === 'add'
                        ? 'Add '
                        : '';
                const label = `${actionPrefix}${item.name || `Actor #${item.actor_id}`}`;
                return (
                  <li
                    key={`${item.type || 'link'}-${item.actor_id ?? idx}`}
                    className="rounded-lg border border-danger/35 bg-surface px-3 py-2.5"
                  >
                    <p className="text-xs font-semibold text-ink-primary">
                      {label}
                    </p>
                    {item.errorMessage && (
                      <p className="mt-0.5 text-xs text-danger-ink">
                        {item.errorMessage}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {onFinishPartial && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onFinishPartial}
              disabled={isSubmitting}
            >
              {isCreatePartial && partialFailure.movieId
                ? 'View movie anyway'
                : 'Done'}
            </Button>
          )}
          {onRetryPartial && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onRetryPartial}
              isLoading={isSubmitting}
            >
              {isCreatePartial ? 'Retry failed actors' : 'Retry failed cast changes'}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {visibleError && (
        <ErrorMessage
          title={
            isEditMode ? 'Could not update movie' : 'Could not create movie'
          }
          message={visibleError}
        />
      )}

      <fieldset className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Basic Information
        </legend>

        <Input
          label="Title"
          name="title"
          type="text"
          placeholder="e.g. Inception"
          value={values.title}
          onChange={(event) => handleFieldChange('title', event.target.value)}
          onBlur={(event) => handleFieldBlur('title', event.target.value)}
          error={fieldErrors.title}
          disabled={isSubmitting}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Producer"
            name="producer_name"
            type="text"
            placeholder="e.g. Christopher Nolan"
            value={values.producer_name}
            onChange={(event) =>
              handleFieldChange('producer_name', event.target.value)
            }
            onBlur={(event) =>
              handleFieldBlur('producer_name', event.target.value)
            }
            error={fieldErrors.producer_name}
            disabled={isSubmitting}
          />

          <Input
            label="IMDb rating"
            name="imdb_rating"
            type="number"
            step="0.1"
            min="0"
            max="10"
            placeholder="0.0 – 10.0 (optional)"
            value={values.imdb_rating}
            onChange={(event) =>
              handleFieldChange('imdb_rating', event.target.value)
            }
            onBlur={(event) =>
              handleFieldBlur('imdb_rating', event.target.value)
            }
            error={fieldErrors.imdb_rating}
            disabled={isSubmitting}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={storylineId}
            className="text-sm font-medium text-ink-primary"
          >
            Storyline
          </label>
          <textarea
            id={storylineId}
            name="story_line"
            rows={4}
            placeholder="Brief synopsis of the film…"
            value={values.story_line}
            onChange={(event) =>
              handleFieldChange('story_line', event.target.value)
            }
            onBlur={(event) =>
              handleFieldBlur('story_line', event.target.value)
            }
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.story_line)}
            aria-describedby={
              fieldErrors.story_line ? `${storylineId}-error` : undefined
            }
            className={`w-full rounded-lg border bg-surface-input p-3 text-sm text-ink-primary placeholder:text-ink-muted/70 transition-colors focus:outline-none ${
              fieldErrors.story_line
                ? 'border-danger focus:border-danger'
                : 'border-border-subtle hover:border-primary focus:border-primary'
            }`}
          />
          {fieldErrors.story_line && (
            <p
              id={`${storylineId}-error`}
              className="text-xs text-danger-ink"
              role="alert"
            >
              {fieldErrors.story_line}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Category & Release Date
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={categoryId}
              className="text-sm font-medium text-ink-primary"
            >
              Category
            </label>
            <select
              id={categoryId}
              name="category"
              value={values.category}
              onChange={(event) =>
                handleFieldChange('category', event.target.value)
              }
              onBlur={(event) =>
                handleFieldBlur('category', event.target.value)
              }
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.category)}
              aria-describedby={
                fieldErrors.category ? `${categoryId}-error` : undefined
              }
              className={`h-10 w-full rounded-lg border bg-surface-input px-3 text-sm text-ink-primary transition-colors focus:outline-none ${
                fieldErrors.category
                  ? 'border-danger focus:border-danger'
                  : 'border-border-subtle hover:border-primary focus:border-primary'
              }`}
            >
              <option value="">Select category…</option>
              {categoryOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p
                id={`${categoryId}-error`}
                className="text-xs text-danger-ink"
                role="alert"
              >
                {fieldErrors.category}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={statusId}
              className="text-sm font-medium text-ink-primary"
            >
              Status
            </label>
            <select
              id={statusId}
              name="status"
              value={values.status}
              onChange={(event) => handleStatusChange(event.target.value)}
              onBlur={(event) => handleFieldBlur('status', event.target.value)}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.status)}
              aria-describedby={
                fieldErrors.status ? `${statusId}-error` : undefined
              }
              className={`h-10 w-full rounded-lg border bg-surface-input px-3 text-sm capitalize text-ink-primary transition-colors focus:outline-none ${
                fieldErrors.status
                  ? 'border-danger focus:border-danger'
                  : 'border-border-subtle hover:border-primary focus:border-primary'
              }`}
            >
              {statusOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {fieldErrors.status && (
              <p
                id={`${statusId}-error`}
                className="text-xs text-danger-ink"
                role="alert"
              >
                {fieldErrors.status}
              </p>
            )}
          </div>
        </div>

        <Input
          label="Release date"
          name="release_date"
          type="date"
          min={dateConstraints.min}
          max={dateConstraints.max}
          hint={releaseDateHint}
          value={values.release_date}
          onChange={(event) =>
            handleFieldChange('release_date', event.target.value)
          }
          onBlur={(event) =>
            handleFieldBlur('release_date', event.target.value)
          }
          error={fieldErrors.release_date}
          disabled={isSubmitting}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Movie Poster
        </legend>

        <ImageUploadField
          name="image"
          label="Poster image"
          existingImageUrl={values.existing_poster_url}
          selectedFile={selectedImage}
          onFileChange={handleImageChange}
          error={fieldErrors.image}
          disabled={isSubmitting}
          required={!isEditMode}
          previewVariant="poster"
          preserveHint="Current poster will be preserved unless you select a replacement image."
          emptyHint="Required on creation. Select a JPG, PNG, WebP, or GIF file up to 5 MB."
        />
      </fieldset>

      <section
        aria-label="Actors and cast"
        className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Actors & Cast
          </h3>
          {inRouter ? (
            <Link
              to={ROUTES.ACTORS}
              className="text-xs font-medium text-ink-primary underline underline-offset-4 hover:text-ink-muted"
            >
              Manage actors directory
            </Link>
          ) : (
            <a
              href={ROUTES.ACTORS}
              className="text-xs font-medium text-ink-primary underline underline-offset-4 hover:text-ink-muted"
            >
              Manage actors directory
            </a>
          )}
        </div>

        <p className="text-xs leading-relaxed text-ink-muted">
          {isEditMode
            ? 'Add actors, edit roles or character names, or remove cast credits when saving.'
            : 'Optionally search and assign existing actors. Cast members are linked automatically after the movie is created.'}
        </p>

        <MovieCastManager
          cast={cast}
          initialCast={baselineCast}
          onChange={setCast}
          disabled={isSubmitting}
          fieldErrors={castErrors}
          initialSearchResults={castInitialSearchResults}
          searchActors={searchActors}
        />
      </section>

      <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
          {resolvedSubmitLabel}
        </Button>
      </div>
    </form>
  );
}
