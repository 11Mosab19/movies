const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CALENDAR_MIDNIGHT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]00:00:00(?:\.0+)?(?:Z|[+-]00:00)?)?$/;

export function getTodayLocalDateString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidCalendarDateString(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!DATE_INPUT_PATTERN.test(trimmed)) return false;

  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export function toDateInputValue(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (DATE_INPUT_PATTERN.test(trimmed)) return trimmed;

  const calendarPrefix = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
  if (calendarPrefix) return calendarPrefix[1];

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return getTodayLocalDateString(parsed);
}

export function formatRuntime(minutes) {
  const numeric = Number(minutes);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const hours = Math.floor(numeric / 60);
  const mins = Math.round(numeric % 60);

  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatDate(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const calendarMatch = value.trim().match(CALENDAR_MIDNIGHT_PATTERN);
    if (calendarMatch) {
      const localDate = new Date(
        Number(calendarMatch[1]),
        Number(calendarMatch[2]) - 1,
        Number(calendarMatch[3])
      );
      if (Number.isNaN(localDate.getTime())) return '';
      return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(localDate);
    }
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatYear(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return String(date.getUTCFullYear());
}

export function formatRating(value, { allowZero = false } = {}) {
  if (value === null || value === undefined || value === '') return '—';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '—';
  if (!allowZero && numeric <= 0) return '—';
  if (numeric < 0) return '—';
  return numeric.toFixed(1);
}

export function isSafeHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSafeInternalRedirect(target, fallback = '/') {
  if (typeof target !== 'string') return fallback;
  const trimmed = target.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return fallback;
}

export function resolvePostLoginRedirect(target, fallback = '/') {
  const candidate = getSafeInternalRedirect(target, fallback);
  const pathname = candidate.split(/[?#]/)[0];
  if (pathname === '/login' || pathname === '/register') {
    return fallback;
  }
  return candidate;
}

export function getFirstName(fullName) {
  if (typeof fullName !== 'string') return '';
  const trimmed = fullName.trim();
  if (!trimmed) return '';
  const [firstName = ''] = trimmed.split(/\s+/);
  return firstName;
}

export function getInitials(name) {
  if (typeof name !== 'string' || !name.trim()) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function extractErrorMessage(error, fallback = 'Something went wrong.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;

  const status = error?.response?.status;
  const apiMessage =
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.userMessage;

  if (typeof status === 'number' && status >= 500) {
    if (
      typeof apiMessage === 'string' &&
      apiMessage.trim() &&
      apiMessage.trim().toLowerCase() === 'internal server error'
    ) {
      return 'Internal server error. Please try again later.';
    }
    return 'Server error. Please try again later.';
  }

  if (typeof apiMessage === 'string' && apiMessage.trim()) {
    return apiMessage;
  }

  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message;
  }

  return fallback;
}
