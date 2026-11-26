import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../../../shared/utils/formatters.js';
import { useAuth } from '../../auth/hooks/useAuth.js';
import { usersApi } from '../api/usersApi.js';

export function useProfile() {
  const { user, updateUserState } = useAuth();
  const [profile, setProfile] = useState(user);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setError('');
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadProfile() {
      try {
        const freshProfile = await usersApi.getProfile();
        if (!isCancelled) {
          setProfile(freshProfile);
          updateUserState(freshProfile);
        }
      } catch (err) {
        if (!isCancelled) {
          setError(
            extractErrorMessage(err, 'Could not load profile details.')
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadProfile();
    return () => {
      isCancelled = true;
    };
  }, [updateUserState, refreshTick]);

  const saveProfile = useCallback(
    async (payload) => {
      const updated = await usersApi.updateProfile(payload);
      setProfile(updated);
      updateUserState(updated);
      return updated;
    },
    [updateUserState]
  );

  const changePassword = useCallback(async (payload) => {
    return usersApi.changePassword(payload);
  }, []);

  return {
    profile: profile ?? user,
    isLoading,
    error,
    refetch,
    saveProfile,
    changePassword,
  };
}
