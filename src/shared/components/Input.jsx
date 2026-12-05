import { useId, useState } from 'react';
import { Button } from './Button.jsx';

function EyeIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export function Input({
  label,
  error,
  hint,
  id,
  type = 'text',
  className = '',
  inputClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const isPassword = type === 'password';
  const [showPassword, setShowPassword] = useState(false);

  const resolvedType = isPassword
    ? showPassword
      ? 'text'
      : 'password'
    : type;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  const toggleLabel = showPassword ? 'Hide password' : 'Show password';

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-ink-primary"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`h-10 w-full rounded-lg border bg-surface-input ${
            isPassword ? 'pl-3.5 pr-11' : 'px-3.5'
          } text-sm text-ink-primary placeholder:text-ink-muted/70 transition-colors ${
            error
              ? 'border-danger focus:border-danger'
              : 'border-border-subtle hover:border-primary focus:border-primary'
          } focus:outline-none ${inputClassName}`}
          {...props}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={Boolean(props.disabled)}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={toggleLabel}
            aria-pressed={showPassword}
            title={toggleLabel}
            className="absolute right-1 top-1/2 -translate-y-1/2"
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        )}
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-danger-ink" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
