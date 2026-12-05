import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Modal } from '../../../shared/components/Modal.jsx';

export function DeleteMovieModal({
  isOpen,
  movieTitle = '',
  onClose,
  onConfirm,
  isDeleting = false,
  error = '',
}) {
  const label = movieTitle ? `"${movieTitle}"` : 'this film';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete movie?"
      canClose={!isDeleting}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-ink-muted">
          Are you sure you want to permanently delete {label}? This action cannot be undone.
        </p>

        {error && <ErrorMessage title="Could not delete movie" message={error} />}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="md"
            onClick={onConfirm}
            isLoading={isDeleting}
          >
            Delete movie
          </Button>
        </div>
      </div>
    </Modal>
  );
}
