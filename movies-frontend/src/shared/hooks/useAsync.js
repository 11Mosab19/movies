import { useCallback, useEffect, useRef, useState } from 'react';
import { extractErrorMessage } from '../utils/formatters.js';

export function useAsync(asyncFn, { immediate = false } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(immediate);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const execute = useCallback(
    async (...args) => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await asyncFn(...args);
        if (isMountedRef.current) {
          setData(result);
        }
        return result;
      } catch (err) {
        const message = extractErrorMessage(err);
        if (isMountedRef.current) {
          setError(message);
        }
        throw err;
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [asyncFn]
  );

  useEffect(() => {
    if (!immediate) return undefined;
    let isCancelled = false;

    async function runInitial() {
      try {
        const result = await asyncFn();
        if (!isCancelled && isMountedRef.current) {
          setData(result);
        }
      } catch (err) {
        if (!isCancelled && isMountedRef.current) {
          setError(extractErrorMessage(err));
        }
      } finally {
        if (!isCancelled && isMountedRef.current) {
          setIsLoading(false);
        }
      }
    }

    runInitial();
    return () => {
      isCancelled = true;
    };
  }, [immediate, asyncFn]);

  return { data, setData, error, setError, isLoading, execute };
}
