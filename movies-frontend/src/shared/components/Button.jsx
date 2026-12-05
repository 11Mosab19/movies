const VARIANT_CLASSES = {
  primary:
    'bg-primary text-on-primary font-semibold hover:bg-primary-hover disabled:bg-primary/50',
  secondary:
    'bg-surface-elevated text-ink-primary border border-border-subtle hover:border-primary-hover hover:bg-primary-hover hover:text-on-primary',
  ghost:
    'bg-transparent text-ink-muted hover:text-ink-primary hover:bg-surface-elevated',
  danger:
    'bg-danger/15 text-danger-ink border border-danger/35 hover:bg-danger/25',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-sm rounded-lg',
  icon: 'h-8 w-8 rounded-md text-xs',
};

export function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className = '',
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {isLoading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
