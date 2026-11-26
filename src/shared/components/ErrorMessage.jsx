import { Button } from './Button.jsx';

export function ErrorMessage({
  title = 'Could not load data',
  message,
  onRetry = null,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-[#E05D5D]/35 bg-[#E05D5D]/10 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h3 className="text-sm font-semibold text-[#F6B4B4]">{title}</h3>
        {message && <p className="mt-1 text-sm text-[#E5B8B8]">{message}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
