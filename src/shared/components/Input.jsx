import { useId } from 'react';

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  inputClassName = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-[#F3F1EC]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`h-10 w-full rounded-lg border bg-[#11141A] px-3.5 text-sm text-[#F3F1EC] placeholder:text-[#687182] transition-colors ${
          error
            ? 'border-[#E05D5D] focus:border-[#E05D5D]'
            : 'border-[#262B36] hover:border-[#373E4E] focus:border-[#E5A93B]'
        } focus:outline-none ${inputClassName}`}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-xs text-[#F28B8B]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-[#9AA3B2]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
