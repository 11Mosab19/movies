import { useCallback, useRef, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';

export function createLogoutConfirmationController({
  getState,
  setState,
  logout,
  onSuccess,
}) {
  let activePromise = null;

  const openDialog = () => {
    setState((prev) => ({
      ...prev,
      isOpen: true,
      error: '',
    }));
  };

  const closeDialog = () => {
    if (activePromise || getState().isLoggingOut) return;
    setState((prev) => ({
      ...prev,
      isOpen: false,
      error: '',
    }));
  };

  const confirmLogout = async () => {
    if (activePromise || getState().isLoggingOut) {
      return activePromise;
    }

    setState((prev) => ({
      ...prev,
      isLoggingOut: true,
      error: '',
    }));

    activePromise = (async () => {
      try {
        await logout();
        setState({
          isOpen: false,
          isLoggingOut: false,
          error: '',
        });
        if (typeof onSuccess === 'function') {
          onSuccess();
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isLoggingOut: false,
          error: extractErrorMessage(
            err,
            'Could not sign out. Please try again.'
          ),
        }));
      } finally {
        activePromise = null;
      }
    })();

    return activePromise;
  };

  return {
    openDialog,
    closeDialog,
    confirmLogout,
  };
}

export function useLogoutConfirmation({ logout, onSuccess }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const inFlightRef = useRef(false);

  const openDialog = useCallback(() => {
    setError('');
    setIsOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    if (inFlightRef.current) return;
    setError('');
    setIsOpen(false);
  }, []);

  const confirmLogout = useCallback(async () => {
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    setIsLoggingOut(true);
    setError('');

    try {
      await logout();
      setIsOpen(false);
      if (typeof onSuccess === 'function') {
        onSuccess();
      }
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Could not sign out. Please try again.')
      );
    } finally {
      inFlightRef.current = false;
      setIsLoggingOut(false);
    }
  }, [logout, onSuccess]);

  return {
    isOpen,
    isLoggingOut,
    error,
    openDialog,
    closeDialog,
    confirmLogout,
  };
}
