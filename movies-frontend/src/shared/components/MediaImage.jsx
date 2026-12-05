import { useState } from 'react';
import {
  resolveImageUrl,
  shouldShowImagePlaceholder,
} from '../utils/imageUtils.js';

function PlaceholderIcon({ variant }) {
  if (variant === 'actor') {
    return (
      <svg
        className="h-5 w-5 text-ink-muted"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
    );
  }

  return (
    <svg
      className="h-7 w-7 text-ink-muted/70"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 5v14M17 5v14" />
    </svg>
  );
}

export function MediaImage({
  src,
  alt = '',
  variant = 'poster',
  placeholderLabel = '',
  className = '',
  imgClassName = 'h-full w-full object-cover',
  loading = 'lazy',
}) {
  const resolvedSrc = resolveImageUrl(src);
  const [failedSrc, setFailedSrc] = useState(null);
  const showPlaceholder = shouldShowImagePlaceholder(resolvedSrc, failedSrc);

  return (
    <div
      className={`relative overflow-hidden bg-surface-elevated ${className}`}
    >
      {showPlaceholder ? (
        <div
          role="img"
          aria-label={alt || placeholderLabel || 'Image unavailable'}
          className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-center text-ink-muted"
        >
          <PlaceholderIcon variant={variant} />
          {placeholderLabel ? (
            <span className="line-clamp-2 text-xs font-medium text-ink-muted">
              {placeholderLabel}
            </span>
          ) : null}
        </div>
      ) : (
        <img
          src={resolvedSrc}
          alt={alt}
          loading={loading}
          onError={() => setFailedSrc(resolvedSrc)}
          className={imgClassName}
        />
      )}
    </div>
  );
}
