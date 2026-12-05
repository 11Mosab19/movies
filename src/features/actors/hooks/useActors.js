import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { actorsApi } from '../api/actorsApi.js';

export function useActors({ name = '', enabled = true } = {}) {
  const [actors, setActors] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    if (!enabled) return;
    setRefreshTick((tick) => tick + 1);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();

    async function loadActors() {
      setIsLoading(true);
      setError('');
      try {
        const items = await actorsApi.getActors(
          { name },
          { signal: controller.signal }
        );
        setActors(items);
      } catch (err) {
        if (axios.isCancel(err) || err?.name === 'CanceledError') return;
        setError(extractErrorMessage(err, 'Could not load actors.'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadActors();
    return () => controller.abort();
  }, [name, enabled, refreshTick]);

  return {
    actors: enabled ? actors : [],
    isLoading: enabled ? isLoading : false,
    error: enabled ? error : '',
    refetch,
  };
}
