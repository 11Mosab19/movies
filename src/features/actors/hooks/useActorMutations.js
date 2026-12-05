import { useCallback, useRef, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { actorsApi } from '../api/actorsApi.js';

export function createActorMutationController({
  apiClient = actorsApi,
  onStateChange = () => {},
} = {}) {
  let activeAction = null;

  const runMutation = async (busyKey, fallbackMessage, action) => {
    if (activeAction) {
      return activeAction;
    }

    onStateChange({ [busyKey]: true, error: '' });

    activeAction = (async () => {
      try {
        const result = await action();
        onStateChange({ [busyKey]: false, error: '' });
        return result;
      } catch (err) {
        const message = extractErrorMessage(err, fallbackMessage);
        onStateChange({ [busyKey]: false, error: message });
        throw err;
      } finally {
        activeAction = null;
      }
    })();

    return activeAction;
  };

  return {
    createActor: (payload) =>
      runMutation('isSubmitting', 'Could not create actor.', () =>
        apiClient.createActor(payload)
      ),
    updateActor: (actorId, payload) =>
      runMutation('isSubmitting', 'Could not update actor.', () =>
        apiClient.updateActor(actorId, payload)
      ),
    deleteActor: (actorId) =>
      runMutation('isDeleting', 'Could not delete actor.', () =>
        apiClient.deleteActor(actorId)
      ),
  };
}

export function useActorMutations() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const lockRef = useRef(false);

  const clearError = useCallback(() => {
    setError('');
  }, []);

  const createActor = useCallback(async (payload) => {
    if (lockRef.current) return null;
    lockRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      return await actorsApi.createActor(payload);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create actor.'));
      throw err;
    } finally {
      lockRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  const updateActor = useCallback(async (actorId, payload) => {
    if (lockRef.current) return null;
    lockRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      return await actorsApi.updateActor(actorId, payload);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update actor.'));
      throw err;
    } finally {
      lockRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  const deleteActor = useCallback(async (actorId) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setIsDeleting(true);
    setError('');
    try {
      await actorsApi.deleteActor(actorId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete actor.'));
      throw err;
    } finally {
      lockRef.current = false;
      setIsDeleting(false);
    }
  }, []);

  return {
    isSubmitting,
    isDeleting,
    error,
    clearError,
    createActor,
    updateActor,
    deleteActor,
  };
}
