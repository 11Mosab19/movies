import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { actorsApi } from '../api/actorsApi.js';

export function useActorDetails(actorId) {
  const [actor, setActor] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(actorId));
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!actorId) return undefined;
    const controller = new AbortController();

    async function loadActor() {
      setIsLoading(true);
      setError('');
      try {
        const item = await actorsApi.getActorById(actorId, {
          signal: controller.signal,
        });
        setActor(item);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load actor details.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadActor();
    return () => controller.abort();
  }, [actorId, refreshTick]);

  return {
    actor,
    setActor,
    isLoading,
    error,
    refetch,
  };
}
