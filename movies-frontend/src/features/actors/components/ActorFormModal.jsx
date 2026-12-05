import { Modal } from '../../../shared/components/Modal.jsx';
import { ActorForm } from './ActorForm.jsx';

export function ActorFormModal({
  isOpen,
  onClose,
  initialActor = null,
  onSubmit,
  isSubmitting = false,
  error = '',
}) {
  const isEditMode = Boolean(initialActor);
  const title = isEditMode ? 'Edit actor' : 'Add actor';
  const formKey = isEditMode
    ? `edit-${initialActor?.id ?? 'actor'}-${isOpen}`
    : `create-actor-${isOpen}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      canClose={!isSubmitting}
      maxWidthClass="max-w-xl"
    >
      <ActorForm
        key={formKey}
        initialActor={initialActor}
        onSubmit={onSubmit}
        onCancel={onClose}
        isSubmitting={isSubmitting}
        submitError={error}
      />
    </Modal>
  );
}
