import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  extractErrorMessage,
  resolvePostLoginRedirect,
} from '../../../shared/utils/formatters.js';
import { useAuth } from '../hooks/useAuth.js';
import {
  applyFieldBlurValidation,
  applyFieldChangeValidation,
  updateFieldErrorMap,
  validateEmailField,
  validateLoginForm,
  validateLoginPasswordField,
} from '../utils/authValidation.js';

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(
    () => location.state?.registeredEmail || ''
  );
  const notice = location.state?.notice || '';
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const handleFieldChange = (field, nextValue, validateField) => {
    setFieldErrors((prev) =>
      applyFieldChangeValidation({
        touched,
        errors: prev,
        field,
        validateField: () => validateField(nextValue),
      })
    );
  };

  const handleFieldBlur = (field, value, validateField) => {
    setTouched((prevTouched) =>
      applyFieldBlurValidation({
        touched: prevTouched,
        errors: fieldErrors,
        field,
        validateField: () => validateField(value),
      }).touched
    );
    setFieldErrors((prevErrors) =>
      updateFieldErrorMap(prevErrors, field, validateField(value))
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setSubmitError('');
    setTouched({ email: true, password: true });

    const { errors, isValid } = validateLoginForm({ email, password });
    setFieldErrors(errors);
    if (!isValid) return;

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const destination = resolvePostLoginRedirect(
        location.state?.from,
        ROUTES.HOME
      );
      navigate(destination, { replace: true });
    } catch (error) {
      setSubmitError(
        extractErrorMessage(error, 'Sign in failed. Check your credentials.')
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {notice && !submitError && (
        <p
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-3.5 py-2 text-sm text-success-ink"
        >
          {notice}
        </p>
      )}

      {submitError && (
        <ErrorMessage title="Unable to sign in" message={submitError} />
      )}

      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => {
          const nextValue = event.target.value;
          setEmail(nextValue);
          handleFieldChange('email', nextValue, validateEmailField);
        }}
        onBlur={(event) =>
          handleFieldBlur('email', event.target.value, validateEmailField)
        }
        error={fieldErrors.email}
      />

      <Input
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(event) => {
          const nextValue = event.target.value;
          setPassword(nextValue);
          handleFieldChange('password', nextValue, validateLoginPasswordField);
        }}
        onBlur={(event) =>
          handleFieldBlur(
            'password',
            event.target.value,
            validateLoginPasswordField
          )
        }
        error={fieldErrors.password}
      />

      <Button
        type="submit"
        size="lg"
        isLoading={isSubmitting}
        className="mt-2 w-full"
      >
        Sign in
      </Button>
    </form>
  );
}
