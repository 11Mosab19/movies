import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { useAuth } from '../hooks/useAuth.js';

export function RegisterForm() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Name is required.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 8 || password.length > 72) {
      nextErrors.password = 'Password must be between 8 and 72 characters.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    if (!validate()) return;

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
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && (
        <ErrorMessage title="Registration failed" message={submitError} />
      )}

      <Input
        label="Full name"
        type="text"
        name="name"
        autoComplete="name"
        placeholder="Nadia Hassan"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fieldErrors.name}
      />

      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email}
      />

      <Input
        label="Password"
        type="password"
        name="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password}
      />

      <Input
        label="Confirm password"
        type="password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Repeat your password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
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
