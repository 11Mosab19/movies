import {
  getTodayLocalDateString,
  isValidCalendarDateString,
  toDateInputValue,
} from '../../../shared/utils/formatters.js';
import { isFileLike, validateImageFile } from '../../../shared/utils/imageUtils.js';
import { buildActorFormData } from '../api/actorsApi.js';

export {
  getTodayLocalDateString,
  isValidCalendarDateString,
  toDateInputValue,
};

export function getBirthDateConstraints(today = getTodayLocalDateString()) {
  return { min: undefined, max: today };
}

export function getInitialActorFormValues(actor = null) {
  return {
    name: actor?.name ?? '',
    home_land: actor?.home_land ?? '',
    date_of_birth: toDateInputValue(actor?.date_of_birth),
    existing_image_url: actor?.image_url ?? '',
  };
}

export function validateActorField(
  field,
  value,
  { isEditMode = false, today = getTodayLocalDateString() } = {}
) {
  if (field === 'image') {
    return validateImageFile(value, {
      required: !isEditMode,
      label: 'Actor photo',
    });
  }

  const stringValue =
    value === null || value === undefined ? '' : String(value);
  const trimmed = stringValue.trim();

  switch (field) {
    case 'name':
      return trimmed ? '' : 'Actor name is required.';
    case 'home_land':
      return trimmed ? '' : 'Homeland is required.';
    case 'date_of_birth': {
      if (!trimmed) return 'Date of birth is required.';
      if (!isValidCalendarDateString(trimmed)) {
        return 'Enter a valid date of birth (YYYY-MM-DD).';
      }
      if (trimmed > today) {
        return 'Date of birth cannot be in the future.';
      }
      return '';
    }
    default:
      return '';
  }
}

export function validateActorForm(
  values,
  {
    isEditMode = false,
    selectedImage = null,
    today = getTodayLocalDateString(),
  } = {}
) {
  const errors = {};
  const fields = ['name', 'home_land', 'date_of_birth'];

  for (const field of fields) {
    const error = validateActorField(field, values?.[field], {
      isEditMode,
      today,
    });
    if (error) {
      errors[field] = error;
    }
  }

  const imageError = validateActorField('image', selectedImage, { isEditMode });
  if (imageError) {
    errors.image = imageError;
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

export function buildActorUpdateFields(
  values,
  selectedImage = null,
  initialActor = null
) {
  const initialValues = getInitialActorFormValues(initialActor);
  const fields = {};

  const normalizedValues = {
    name: String(values?.name ?? '').trim(),
    home_land: String(values?.home_land ?? '').trim(),
    date_of_birth: toDateInputValue(String(values?.date_of_birth ?? '')),
  };

  for (const key of Object.keys(normalizedValues)) {
    const initialVal = String(initialValues[key] ?? '').trim();
    if (!initialActor || normalizedValues[key] !== initialVal) {
      if (normalizedValues[key] !== '') {
        fields[key] = normalizedValues[key];
      }
    }
  }

  if (isFileLike(selectedImage)) {
    fields.image = selectedImage;
  }

  return fields;
}

export function buildActorPayload(
  values,
  selectedImage = null,
  initialActor = null
) {
  if (!initialActor) {
    return buildActorFormData({
      name: String(values?.name ?? '').trim(),
      home_land: String(values?.home_land ?? '').trim(),
      date_of_birth: toDateInputValue(String(values?.date_of_birth ?? '')),
      image: selectedImage,
    });
  }

  const updateFields = buildActorUpdateFields(
    values,
    selectedImage,
    initialActor
  );
  return buildActorFormData(updateFields);
}
