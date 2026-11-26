const VARIANT_CLASSES = {
  primary:
    'bg-[#E5A93B] text-[#0F1115] font-semibold hover:bg-[#EFB84F] disabled:bg-[#E5A93B]/50',
  secondary:
    'bg-[#1E222B] text-[#F3F1EC] border border-[#262B36] hover:border-[#3A4152] hover:bg-[#252A35]',
  ghost:
    'bg-transparent text-[#9AA3B2] hover:text-[#F3F1EC] hover:bg-[#1E222B]',
  danger:
    'bg-[#E05D5D]/15 text-[#F28B8B] border border-[#E05D5D]/35 hover:bg-[#E05D5D]/25',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-sm rounded-lg',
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
