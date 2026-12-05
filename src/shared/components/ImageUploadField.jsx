import { useEffect, useId, useMemo, useRef } from 'react';
import {
  createFilePreviewUrl,
  formatFileSize,
  revokeFilePreviewUrl,
} from '../utils/imageUtils.js';
import { Button } from './Button.jsx';
import { MediaImage } from './MediaImage.jsx';

export function ImageUploadField({
  id,
  name = 'image',
  label = 'Image',
  existingImageUrl = '',
  selectedFile = null,
  onFileChange,
  error = '',
  disabled = false,
  required = false,
  previewVariant = 'poster',
  preserveHint = 'Existing image will be preserved unless you choose a replacement.',
  emptyHint = 'JPG, PNG, WebP, or GIF up to 5 MB.',
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const fileInputRef = useRef(null);

  const localPreviewUrl = useMemo(
    () => createFilePreviewUrl(selectedFile),
    [selectedFile]
  );

  useEffect(() => {
    return () => {
      revokeFilePreviewUrl(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const hasSelectedFile = Boolean(selectedFile);
  const hasExistingImage = Boolean(
    typeof existingImageUrl === 'string' && existingImageUrl.trim()
  );

  const handleInputChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    onFileChange?.(file);
  };

  const handleTriggerPicker = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleRemoveSelected = () => {
    if (disabled) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onFileChange?.(null);
  };

  const previewFrameClass =
    previewVariant === 'actor'
      ? 'h-28 w-28 rounded-xl'
      : 'h-36 w-24 rounded-lg';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-ink-primary"
        >
          {label}
          {required ? ' *' : ''}
        </label>
        {hasSelectedFile && (
          <span className="text-xs text-ink-muted">
            {selectedFile.name ? `${selectedFile.name} • ` : ''}
            {formatFileSize(selectedFile.size)}
          </span>
        )}
      </div>

      <div
        className={`flex flex-col gap-4 rounded-xl border bg-surface-input p-3.5 sm:flex-row sm:items-center ${
          error ? 'border-danger' : 'border-border-subtle'
        }`}
      >
        <div
          className={`shrink-0 overflow-hidden border border-border-subtle bg-surface-elevated ${previewFrameClass}`}
        >
          {hasSelectedFile && localPreviewUrl ? (
            <img
              src={localPreviewUrl}
              alt={`${label} preview`}
              className="h-full w-full object-cover"
            />
          ) : hasExistingImage ? (
            <MediaImage
              src={existingImageUrl}
              alt={`Current ${label.toLowerCase()}`}
              variant={previewVariant}
              placeholderLabel="Current image"
              loading="eager"
              className="h-full w-full"
            />
          ) : (
            <MediaImage
              src=""
              alt={`No ${label.toLowerCase()} selected`}
              variant={previewVariant}
              placeholderLabel={hasSelectedFile ? 'Selected' : 'No image'}
              className="h-full w-full"
            />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <input
            ref={fileInputRef}
            id={inputId}
            name={name}
            type="file"
            accept="image/*"
            onChange={handleInputChange}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : hintId}
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleTriggerPicker}
              disabled={disabled}
            >
              {hasSelectedFile || hasExistingImage
                ? 'Replace image'
                : 'Choose image'}
            </Button>

            {hasSelectedFile && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemoveSelected}
                disabled={disabled}
              >
                {hasExistingImage ? 'Keep existing image' : 'Remove image'}
              </Button>
            )}
          </div>

          <p id={hintId} className="text-xs leading-relaxed text-ink-muted">
            {hasSelectedFile
              ? 'New image ready to upload.'
              : hasExistingImage
                ? preserveHint
                : emptyHint}
          </p>
        </div>
      </div>

      {error && (
        <p id={errorId} className="text-xs text-danger-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
