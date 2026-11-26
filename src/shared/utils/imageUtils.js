import { isSafeHttpUrl } from './formatters.js';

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
