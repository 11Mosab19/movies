import { isSafeHttpUrl } from './formatters.js';

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const IMAGE_EXTENSION_PATTERN = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;

export function resolveImageUrl(src) {
  if (typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed || !isSafeHttpUrl(trimmed)) {
    return null;
  }
  return trimmed;
}

export function shouldShowImagePlaceholder(resolvedSrc, failedSrc) {
  return !resolvedSrc || failedSrc === resolvedSrc;
}

export function isFileLike(value) {
  if (!value || typeof value !== 'object') return false;
  if (typeof File !== 'undefined' && value instanceof File) return true;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;
  return (
    typeof value.size === 'number' &&
    typeof value.slice === 'function' &&
    typeof value.arrayBuffer === 'function'
  );
}

export function validateImageFile(
  file,
  { required = false, label = 'Image' } = {}
) {
  if (!file || !isFileLike(file)) {
    return required ? `${label} is required.` : '';
  }

  const mimeType = typeof file.type === 'string' ? file.type.trim().toLowerCase() : '';
  const fileName = typeof file.name === 'string' ? file.name.trim() : '';

  if (mimeType) {
    if (!mimeType.startsWith('image/')) {
      return `${label} must be a valid image file (JPG, PNG, WebP, or GIF).`;
    }
  } else if (fileName && !IMAGE_EXTENSION_PATTERN.test(fileName)) {
    return `${label} must be a valid image file (JPG, PNG, WebP, or GIF).`;
  }

  if (file.size <= 0) {
    return `${label} file cannot be empty.`;
  }

  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return `${label} must be 5 MB or smaller.`;
  }

  return '';
}

export function formatFileSize(bytes) {
  const numeric = Number(bytes);
  if (!Number.isFinite(numeric) || numeric <= 0) return '0 B';
  if (numeric < 1024) return `${numeric} B`;
  if (numeric < 1024 * 1024) return `${(numeric / 1024).toFixed(1)} KB`;
  return `${(numeric / (1024 * 1024)).toFixed(2)} MB`;
}

export function createFilePreviewUrl(file) {
  if (!isFileLike(file)) return null;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  try {
    return URL.createObjectURL(file);
  } catch {
    return null;
  }
}

export function revokeFilePreviewUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('blob:')) return;
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}
