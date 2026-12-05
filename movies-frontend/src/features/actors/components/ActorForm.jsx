import { useRef, useState } from 'react';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { ImageUploadField } from '../../../shared/components/ImageUploadField.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import {
  buildActorPayload,
  buildActorUpdateFields,
  getBirthDateConstraints,
  getInitialActorFormValues,
  validateActorField,
  validateActorForm,
} from '../utils/actorForm.js';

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

export function ActorForm({
  initialActor = null,
  onSubmit,
  onCancel = null,
  isSubmitting = false,
  submitError = '',
  submitLabel,
}) {
  const isEditMode = Boolean(initialActor);
  const resolvedSubmitLabel =
    submitLabel || (isEditMode ? 'Save changes' : 'Add actor');

  const [values, setValues] = useState(() =>
    getInitialActorFormValues(initialActor)
  );
  const [selectedImage, setSelectedImage] = useState(null);
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [localError, setLocalError] = useState('');
  const submitLockRef = useRef(false);

  const dateConstraints = getBirthDateConstraints();

  const handleFieldChange = (field, nextValue) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (touched[field]) {
      setFieldErrors((prev) =>
        updateErrorsMap(
          prev,
          field,
          validateActorField(field, nextValue, { isEditMode })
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
        validateActorField(field, currentValue, { isEditMode })
      )
    );
  };

  const handleImageChange = (file) => {
    setSelectedImage(file);
    setTouched((prev) => (prev.image ? prev : { ...prev, image: true }));
    setFieldErrors((prev) =>
      updateErrorsMap(
        prev,
        'image',
        validateActorField('image', file, { isEditMode })
      )
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setLocalError('');
    setTouched({
      name: true,
      home_land: true,
      date_of_birth: true,
      image: true,
    });

    const { errors, isValid } = validateActorForm(values, {
      isEditMode,
      selectedImage,
    });
    setFieldErrors(errors);
    if (!isValid) return;

    if (isEditMode) {
      const changedFields = buildActorUpdateFields(
        values,
        selectedImage,
        initialActor
      );
      if (Object.keys(changedFields).length === 0) {
        setLocalError(
          'Make at least one change or select a new photo before saving.'
        );
        return;
      }
    }

    submitLockRef.current = true;
    try {
      const payload = buildActorPayload(values, selectedImage, initialActor);
      await onSubmit(payload);
    } catch (err) {
      setLocalError(
        err?.userMessage ||
          err?.message ||
          (isEditMode
            ? 'Could not update actor.'
            : 'Could not create actor.')
      );
    } finally {
      submitLockRef.current = false;
    }
  };

  const visibleError = submitError || localError;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {visibleError && (
        <ErrorMessage
          title={
            isEditMode ? 'Could not update actor' : 'Could not create actor'
          }
          message={visibleError}
        />
      )}

      <fieldset className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Actor Information
        </legend>

        <Input
          label="Actor name"
          name="name"
          type="text"
          placeholder="e.g. Leonardo DiCaprio"
          value={values.name}
          onChange={(event) => handleFieldChange('name', event.target.value)}
          onBlur={(event) => handleFieldBlur('name', event.target.value)}
          error={fieldErrors.name}
          disabled={isSubmitting}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Homeland"
            name="home_land"
            type="text"
            placeholder="e.g. United States"
            value={values.home_land}
            onChange={(event) =>
              handleFieldChange('home_land', event.target.value)
            }
            onBlur={(event) =>
              handleFieldBlur('home_land', event.target.value)
            }
            error={fieldErrors.home_land}
            disabled={isSubmitting}
          />

          <Input
            label="Date of birth"
            name="date_of_birth"
            type="date"
            max={dateConstraints.max}
            hint="Select today or an earlier date."
            value={values.date_of_birth}
            onChange={(event) =>
              handleFieldChange('date_of_birth', event.target.value)
            }
            onBlur={(event) =>
              handleFieldBlur('date_of_birth', event.target.value)
            }
            error={fieldErrors.date_of_birth}
            disabled={isSubmitting}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-elevated/35 p-4">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
          Actor Photo
        </legend>

        <ImageUploadField
          name="image"
          label="Actor photo"
          existingImageUrl={values.existing_image_url}
          selectedFile={selectedImage}
          onFileChange={handleImageChange}
          error={fieldErrors.image}
          disabled={isSubmitting}
          required={!isEditMode}
          previewVariant="actor"
          preserveHint="Current photo will be preserved unless you select a replacement image."
          emptyHint="Required on creation. Select a JPG, PNG, WebP, or GIF file up to 5 MB."
        />
      </fieldset>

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
