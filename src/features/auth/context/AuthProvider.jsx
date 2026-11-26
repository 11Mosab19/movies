import { useCallback, useEffect, useMemo, useState } from 'react';
import { AUTH_EVENTS } from '../../../shared/utils/constants.js';
import {
  clearAuthStorage,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken,
} from '../../../shared/utils/storage.js';
import { authApi } from '../api/authApi.js';
import { AuthContext } from './AuthContext.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [isInitializing, setIsInitializing] = useState(() =>
    Boolean(getToken())
  );

  useEffect(() => {
    let isCancelled = false;

    async function hydrateUser() {
      const token = getToken();
      if (!token) {
        setIsInitializing(false);
        return;
      }

      try {
        const currentUser = await authApi.getCurrentUser();
        if (!isCancelled && currentUser) {
          setUser(currentUser);
          setStoredUser(currentUser);
        }
      } catch {
        if (!isCancelled) {
          clearAuthStorage();
          setUser(null);
        }
      } finally {
        if (!isCancelled) {
          setIsInitializing(false);
        }
      }
    }

    hydrateUser();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuthStorage();
      setUser(null);
    };

    window.addEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
    };
  }, []);

  const persistSession = useCallback((session) => {
    if (session?.token) {
      setToken(session.token);
    }
    if (session?.user) {
      setStoredUser(session.user);
      setUser(session.user);
    }
  }, []);

  const login = useCallback(
    async (credentials) => {
      const session = await authApi.login(credentials);
      persistSession(session);
      return session;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const session = await authApi.register(payload);
      persistSession(session);
      return session;
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    try {
      if (getToken()) {
        await authApi.logout();
      }
    } catch {
      // Clear local session even if server logout fails or token expired
    } finally {
      clearAuthStorage();
      setUser(null);
    }
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      setStoredUser(nextUser);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      register,
      logout,
      updateUserState,
    }),
    [user, isInitializing, login, register, logout, updateUserState]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
