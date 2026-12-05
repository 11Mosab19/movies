const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFullNameField(name) {
  if (typeof name !== 'string' || !name.trim()) {
    return 'Name is required.';
  }
  return '';
}

export function validateEmailField(email) {
  const trimmed = typeof email === 'string' ? email.trim() : '';
  if (!trimmed) {
    return 'Email is required.';
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return '';
}

export function validateLoginPasswordField(password) {
  if (!password) {
    return 'Password is required.';
  }
  return '';
}

export function validateRegisterPasswordField(password) {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 72
  ) {
    return 'Password must be between 8 and 72 characters.';
  }
  return '';
}

export function validateConfirmPasswordField(confirmPassword, password) {
  if (confirmPassword !== password) {
    return 'Passwords do not match.';
  }
  return '';
}

export function updateFieldErrorMap(prevErrors, field, errorMessage) {
  if (!errorMessage) {
    if (!prevErrors[field]) return prevErrors;
    const next = { ...prevErrors };
    delete next[field];
    return next;
  }
  if (prevErrors[field] === errorMessage) return prevErrors;
  return { ...prevErrors, [field]: errorMessage };
}

export function applyFieldChangeValidation({
  touched,
  errors,
  field,
  validateField,
}) {
  if (!touched?.[field]) return errors;
  return updateFieldErrorMap(errors, field, validateField());
}

export function applyFieldBlurValidation({
  touched,
  errors,
  field,
  validateField,
}) {
  const nextTouched = touched?.[field]
    ? touched
    : { ...touched, [field]: true };
  const nextErrors = updateFieldErrorMap(errors, field, validateField());
  return { touched: nextTouched, errors: nextErrors };
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  const emailError = validateEmailField(email);
  const passwordError = validateLoginPasswordField(password);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

export function validateRegisterForm({
  name,
  email,
  password,
  confirmPassword,
}) {
  const errors = {};
  const nameError = validateFullNameField(name);
  const emailError = validateEmailField(email);
  const passwordError = validateRegisterPasswordField(password);
  const confirmError = validateConfirmPasswordField(confirmPassword, password);

  if (nameError) errors.name = nameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  if (confirmError) errors.confirmPassword = confirmError;

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}
