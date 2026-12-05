import { MOVIE_CATEGORIES } from '../../../shared/utils/constants.js';
import {
  getTodayLocalDateString,
  isValidCalendarDateString,
  toDateInputValue,
} from '../../../shared/utils/formatters.js';
import { isFileLike, validateImageFile } from '../../../shared/utils/imageUtils.js';
import { buildMovieFormData } from '../api/moviesApi.js';

export const MOVIE_STATUS_OPTIONS = ['released', 'upcoming'];

export {
  getTodayLocalDateString,
  isValidCalendarDateString,
  toDateInputValue,
};

export function getReleaseDateConstraints(
  status,
  today = getTodayLocalDateString()
) {
  const normalized =
    typeof status === 'string' ? status.trim().toLowerCase() : '';
  if (normalized === 'upcoming') {
    return { min: today, max: undefined };
  }
  if (normalized === 'released') {
    return { min: undefined, max: today };
  }
  return { min: undefined, max: undefined };
}

export function isReleaseDateValidForStatus(
  releaseDate,
  status,
  today = getTodayLocalDateString()
) {
  const trimmed = typeof releaseDate === 'string' ? releaseDate.trim() : '';
  if (!trimmed) return true;
  if (!isValidCalendarDateString(trimmed)) return false;

  const normalized =
    typeof status === 'string' ? status.trim().toLowerCase() : '';
  if (normalized === 'upcoming') {
    return trimmed >= today;
  }
  if (normalized === 'released') {
    return trimmed <= today;
  }
  return true;
}

export function getInitialMovieFormValues(movie = null) {
  return {
    title: movie?.title ?? '',
    story_line: movie?.story_line ?? '',
    producer_name: movie?.producer_name ?? '',
    category: movie?.category ?? '',
    status: movie?.status || 'released',
    release_date: toDateInputValue(movie?.release_date),
    imdb_rating:
      movie?.imdb_rating !== null && movie?.imdb_rating !== undefined
        ? String(movie.imdb_rating)
        : '',
    existing_poster_url: movie?.poster_url ?? '',
  };
}

export function getCategorySelectOptions(currentCategory = '') {
  if (
    typeof currentCategory === 'string' &&
    currentCategory.trim() &&
    !MOVIE_CATEGORIES.includes(currentCategory.trim())
  ) {
    return [currentCategory.trim(), ...MOVIE_CATEGORIES];
  }
  return MOVIE_CATEGORIES;
}

export function getStatusSelectOptions(currentStatus = '') {
  if (
    typeof currentStatus === 'string' &&
    currentStatus.trim() &&
    !MOVIE_STATUS_OPTIONS.includes(currentStatus.trim())
  ) {
    return [currentStatus.trim(), ...MOVIE_STATUS_OPTIONS];
  }
  return MOVIE_STATUS_OPTIONS;
}

export function validateMovieField(
  field,
  value,
  {
    status = '',
    isEditMode = false,
    initialHasReleaseDate = false,
    today = getTodayLocalDateString(),
  } = {}
) {
  if (field === 'image') {
    return validateImageFile(value, {
      required: !isEditMode,
      label: 'Movie poster',
    });
  }

  const stringValue =
    value === null || value === undefined ? '' : String(value);
  const trimmed = stringValue.trim();

  switch (field) {
    case 'title':
      return trimmed ? '' : 'Title is required.';
    case 'story_line':
      return trimmed ? '' : 'Storyline is required.';
    case 'producer_name':
      return trimmed ? '' : 'Producer name is required.';
    case 'category': {
      if (!trimmed) return 'Category is required.';
      if (!isEditMode && !MOVIE_CATEGORIES.includes(trimmed)) {
        return 'Select a valid category.';
      }
      return '';
    }
    case 'status': {
      if (!trimmed) return 'Status is required.';
      if (!MOVIE_STATUS_OPTIONS.includes(trimmed.toLowerCase())) {
        return 'Status must be released or upcoming.';
      }
      return '';
    }
    case 'imdb_rating': {
      if (!trimmed) return '';
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 10) {
        return 'IMDb rating must be between 0 and 10.';
      }
      return '';
    }
    case 'release_date': {
      if (!trimmed) {
        if (!isEditMode || initialHasReleaseDate) {
          return 'Release date is required.';
        }
        return '';
      }
      if (!isValidCalendarDateString(trimmed)) {
        return 'Enter a valid release date (YYYY-MM-DD).';
      }
      const normalizedStatus =
        typeof status === 'string' ? status.trim().toLowerCase() : '';
      if (normalizedStatus === 'upcoming' && trimmed < today) {
        return 'Upcoming movies require today or a future release date.';
      }
      if (normalizedStatus === 'released' && trimmed > today) {
        return 'Released movies cannot have a future release date.';
      }
      return '';
    }
    default:
      return '';
  }
}

export function applyMovieStatusChange({
  values,
  touched = {},
  errors = {},
  nextStatus,
  today = getTodayLocalDateString(),
}) {
  const currentReleaseDate = values?.release_date ?? '';
  const dateIsCompatible = isReleaseDateValidForStatus(
    currentReleaseDate,
    nextStatus,
    today
  );

  const nextValues = {
    ...values,
    status: nextStatus,
    release_date: dateIsCompatible ? currentReleaseDate : '',
  };

  const nextTouched = { ...touched };
  const nextErrors = { ...errors };

  if (nextTouched.status) {
    const statusErr = validateMovieField('status', nextStatus);
    if (statusErr) nextErrors.status = statusErr;
    else delete nextErrors.status;
  }

  if (!dateIsCompatible && currentReleaseDate) {
    nextTouched.release_date = true;
    const normalizedStatus =
      typeof nextStatus === 'string' ? nextStatus.trim().toLowerCase() : '';
    nextErrors.release_date =
      normalizedStatus === 'upcoming'
        ? 'Selected release date was cleared because upcoming movies require today or a future date. Please select a valid date.'
        : 'Selected release date was cleared because released movies cannot have a future date. Please select a valid date.';
  } else if (nextTouched.release_date) {
    const dateErr = validateMovieField('release_date', nextValues.release_date, {
      status: nextStatus,
      today,
    });
    if (dateErr) nextErrors.release_date = dateErr;
    else delete nextErrors.release_date;
  }

  return {
    values: nextValues,
    touched: nextTouched,
    errors: nextErrors,
  };
}

export function validateMovieForm(
  values,
  {
    isEditMode = false,
    selectedImage = null,
    initialHasReleaseDate = false,
    today = getTodayLocalDateString(),
  } = {}
) {
  const errors = {};
  const fields = [
    'title',
    'story_line',
    'producer_name',
    'category',
    'status',
    'release_date',
    'imdb_rating',
  ];

  for (const field of fields) {
    const error = validateMovieField(field, values?.[field], {
      status: values?.status,
      isEditMode,
      initialHasReleaseDate,
      today,
    });
    if (error) {
      errors[field] = error;
    }
  }

  const imageError = validateMovieField('image', selectedImage, { isEditMode });
  if (imageError) {
    errors.image = imageError;
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

export function buildMovieUpdateFields(
  values,
  selectedImage = null,
  initialMovie = null
) {
  const initialValues = getInitialMovieFormValues(initialMovie);
  const fields = {};

  const normalizedValues = {
    title: String(values?.title ?? '').trim(),
    story_line: String(values?.story_line ?? '').trim(),
    producer_name: String(values?.producer_name ?? '').trim(),
    category: String(values?.category ?? '').trim(),
    status: String(values?.status ?? '').trim().toLowerCase(),
    release_date: toDateInputValue(String(values?.release_date ?? '')),
  };

  for (const key of Object.keys(normalizedValues)) {
    const initialVal =
      key === 'status'
        ? String(initialValues[key] ?? '').trim().toLowerCase()
        : String(initialValues[key] ?? '').trim();
    if (!initialMovie || normalizedValues[key] !== initialVal) {
      if (normalizedValues[key] !== '') {
        fields[key] = normalizedValues[key];
      }
    }
  }

  const rawImdb =
    values?.imdb_rating === null || values?.imdb_rating === undefined
      ? ''
      : String(values.imdb_rating).trim();
  const initialImdb = String(initialValues.imdb_rating ?? '').trim();

  if (rawImdb !== '') {
    const numericRating = Number(rawImdb);
    const initialNumeric = initialImdb === '' ? null : Number(initialImdb);
    if (
      !initialMovie ||
      initialNumeric === null ||
      numericRating !== initialNumeric
    ) {
      fields.imdb_rating = numericRating;
    }
  }

  if (isFileLike(selectedImage)) {
    fields.image = selectedImage;
  }

  return fields;
}

export function buildMoviePayload(
  values,
  selectedImage = null,
  initialMovie = null
) {
  if (!initialMovie) {
    const rawImdb =
      values?.imdb_rating === null || values?.imdb_rating === undefined
        ? ''
        : String(values.imdb_rating).trim();

    return buildMovieFormData({
      title: String(values?.title ?? '').trim(),
      story_line: String(values?.story_line ?? '').trim(),
      producer_name: String(values?.producer_name ?? '').trim(),
      category: String(values?.category ?? '').trim(),
      status: String(values?.status ?? '').trim().toLowerCase(),
      release_date: toDateInputValue(String(values?.release_date ?? '')),
      imdb_rating: rawImdb === '' ? null : Number(rawImdb),
      image: selectedImage,
    });
  }

  const updateFields = buildMovieUpdateFields(
    values,
    selectedImage,
    initialMovie
  );
  return buildMovieFormData(updateFields);
}
