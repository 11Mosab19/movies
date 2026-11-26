import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Input } from '../../../shared/components/Input.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';
import {
  extractErrorMessage,
  getSafeInternalRedirect,
} from '../../../shared/utils/formatters.js';
import { useAuth } from '../hooks/useAuth.js';

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(
    () => location.state?.registeredEmail || ''
  );
  const notice = location.state?.notice || '';
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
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
      await login({ email: email.trim(), password });
      const destination = getSafeInternalRedirect(
        location.state?.from,
        ROUTES.HOME
      );
      navigate(destination, { replace: true });
    } catch (error) {
      setSubmitError(
        extractErrorMessage(error, 'Sign in failed. Check your credentials.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {notice && !submitError && (
        <p
          role="status"
          className="rounded-lg border border-[#4CAF7D]/40 bg-[#4CAF7D]/10 px-3.5 py-2 text-sm text-[#89D9AE]"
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
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email}
      />

      <div className="relative">
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          inputClassName="pr-16"
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          className="absolute right-3 top-8 text-xs font-medium text-[#9AA3B2] hover:text-[#F3F1EC]"
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      </div>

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
