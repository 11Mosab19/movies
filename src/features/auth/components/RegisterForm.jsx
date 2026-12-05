import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { useAuth } from '../hooks/useAuth.js';
import {
  applyFieldBlurValidation,
  applyFieldChangeValidation,
  updateFieldErrorMap,
  validateConfirmPasswordField,
  validateEmailField,
  validateFullNameField,
  validateRegisterForm,
  validateRegisterPasswordField,
} from '../utils/authValidation.js';

export function RegisterForm() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const handleFieldChange = (field, validateField) => {
    setFieldErrors((prev) =>
      applyFieldChangeValidation({
        touched,
        errors: prev,
        field,
        validateField,
      })
    );
  };

  const handleFieldBlur = (field, validateField) => {
    setTouched((prevTouched) =>
      applyFieldBlurValidation({
        touched: prevTouched,
        errors: fieldErrors,
        field,
        validateField,
      }).touched
    );
    setFieldErrors((prevErrors) =>
      updateFieldErrorMap(prevErrors, field, validateField())
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setSubmitError('');
    setTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    const { errors, isValid } = validateRegisterForm({
      name,
      email,
      password,
      confirmPassword,
    });
    setFieldErrors(errors);
    if (!isValid) return;

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const normalizedEmail = email.trim();
      const result = await register({
        full_name: name.trim(),
        email: normalizedEmail,
        password,
        confirmation_password: confirmPassword,
      });

      if (result?.hasSession) {
        navigate(ROUTES.HOME, { replace: true });
      } else {
        navigate(ROUTES.LOGIN, {
          replace: true,
          state: {
            registeredEmail: normalizedEmail,
            notice: 'Account created. Sign in to continue.',
          },
        });
      }
    } catch (error) {
      setSubmitError(
        extractErrorMessage(error, 'Could not create your account.')
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && (
        <ErrorMessage title="Registration failed" message={submitError} />
      )}

      <Input
        label="Full Name"
        type="text"
        name="name"
        autoComplete="name"
        placeholder="Your name"
        value={name}
        onChange={(event) => {
          const nextName = event.target.value;
          setName(nextName);
          handleFieldChange('name', () => validateFullNameField(nextName));
        }}
        onBlur={(event) =>
          handleFieldBlur('name', () =>
            validateFullNameField(event.target.value)
          )
        }
        error={fieldErrors.name}
      />

      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => {
          const nextEmail = event.target.value;
          setEmail(nextEmail);
          handleFieldChange('email', () => validateEmailField(nextEmail));
        }}
        onBlur={(event) =>
          handleFieldBlur('email', () =>
            validateEmailField(event.target.value)
          )
        }
        error={fieldErrors.email}
      />

      <Input
        label="Password"
        type="password"
        name="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(event) => {
          const nextPassword = event.target.value;
          setPassword(nextPassword);
          setFieldErrors((prev) => {
            let nextErrors = applyFieldChangeValidation({
              touched,
              errors: prev,
              field: 'password',
              validateField: () => validateRegisterPasswordField(nextPassword),
            });
            nextErrors = applyFieldChangeValidation({
              touched,
              errors: nextErrors,
              field: 'confirmPassword',
              validateField: () =>
                validateConfirmPasswordField(confirmPassword, nextPassword),
            });
            return nextErrors;
          });
        }}
        onBlur={(event) =>
          handleFieldBlur('password', () =>
            validateRegisterPasswordField(event.target.value)
          )
        }
        error={fieldErrors.password}
      />

      <Input
        label="Confirm password"
        type="password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Repeat your password"
        value={confirmPassword}
        onChange={(event) => {
          const nextConfirm = event.target.value;
          setConfirmPassword(nextConfirm);
          handleFieldChange('confirmPassword', () =>
            validateConfirmPasswordField(nextConfirm, password)
          );
        }}
        onBlur={(event) =>
          handleFieldBlur('confirmPassword', () =>
            validateConfirmPasswordField(event.target.value, password)
          )
        }
        error={fieldErrors.confirmPassword}
      />

      <Button
        type="submit"
        size="lg"
        isLoading={isSubmitting}
        className="mt-2 w-full"
      >
        Create account
      </Button>
    </form>
  );
}
