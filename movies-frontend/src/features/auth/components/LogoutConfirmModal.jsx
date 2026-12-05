import { Button } from '../../../shared/components/Button.jsx';
import { ErrorMessage } from '../../../shared/components/ErrorMessage.jsx';
import { Modal } from '../../../shared/components/Modal.jsx';

export function LogoutConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  error = '',
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sign out?"
      canClose={!isLoading}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-ink-muted">
          Are you sure you want to sign out of your ScreenLog account?
        </p>

        {error && <ErrorMessage title="Sign out failed" message={error} />}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            Sign Out
          </Button>
        </div>
      </div>
    </Modal>
  );
}
