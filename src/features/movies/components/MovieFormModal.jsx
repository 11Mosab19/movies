import { Modal } from '../../../shared/components/Modal.jsx';
import { MovieForm } from './MovieForm.jsx';

export function MovieFormModal({
  isOpen,
  onClose,
  initialMovie = null,
  onSubmit,
  isSubmitting = false,
  error = '',
  partialFailure = null,
  onRetryPartial = null,
  onFinishPartial = null,
  castInitialSearchResults = [],
  searchActors,
}) {
  const isEditMode = Boolean(initialMovie);
  const title = partialFailure
    ? partialFailure.mode === 'edit'
      ? 'Review cast changes'
      : 'Finish cast setup'
    : isEditMode
      ? 'Edit movie'
      : 'Add movie';
  const formKey = isEditMode
    ? `edit-${initialMovie?.id ?? 'movie'}-${isOpen}`
    : `create-movie-${isOpen}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      canClose={!isSubmitting}
      maxWidthClass="max-w-2xl"
    >
      <MovieForm
        key={formKey}
        initialMovie={initialMovie}
        onSubmit={onSubmit}
        onCancel={onClose}
        isSubmitting={isSubmitting}
        submitError={error}
        partialFailure={partialFailure}
        onRetryPartial={onRetryPartial}
        onFinishPartial={onFinishPartial}
        castInitialSearchResults={castInitialSearchResults}
        searchActors={searchActors}
      />
    </Modal>
  );
}
