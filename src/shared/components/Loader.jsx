export function Loader({ label = 'Loading…', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'flex min-h-[60vh] flex-col items-center justify-center gap-3'
    : 'flex flex-col items-center justify-center gap-3 py-12';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-border-subtle border-t-primary"
        aria-hidden="true"
      />
      <p className="text-sm text-ink-muted">{label}</p>
    </div>
  );
}
