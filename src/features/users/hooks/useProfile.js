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
        if (!isCancelled && freshProfile) {
          setProfile((prev) => ({
            ...prev,
            ...freshProfile,
          }));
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
      await usersApi.updateProfile(payload);
      const freshProfile = await usersApi.getProfile();
      const mergedProfile = {
        ...freshProfile,
        ...(payload.email ? { email: payload.email } : {}),
      };
      setProfile((prev) => ({
        ...prev,
        ...mergedProfile,
      }));
      updateUserState(mergedProfile);
      return mergedProfile;
    },
    [updateUserState]
  );

  const changePassword = useCallback(async (payload) => {
    await usersApi.changePassword(payload);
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
