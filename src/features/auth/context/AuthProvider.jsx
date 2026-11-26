import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AUTH_EVENTS } from '../../../shared/utils/constants.js';
import { clearAccessToken } from '../../../shared/utils/storage.js';
import { AuthContext } from './AuthContext.js';
import {
  performLogin,
  performLogout,
  performRegister,
  restoreAuthSession,
} from './authSession.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const sessionEpochRef = useRef(0);

  useEffect(() => {
    let isCancelled = false;
    const startEpoch = sessionEpochRef.current;

    async function hydrateSession() {
      try {
        const restoredUser = await restoreAuthSession();
        if (!isCancelled && sessionEpochRef.current === startEpoch) {
          setUser(restoredUser);
        }
      } finally {
        if (!isCancelled) {
          setIsInitializing(false);
        }
      }
    }

    hydrateSession();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      sessionEpochRef.current += 1;
      clearAccessToken();
      setUser(null);
    };

    window.addEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    sessionEpochRef.current += 1;
    const session = await performLogin(credentials);
    if (session?.user) {
      setUser(session.user);
    }
    return session;
  }, []);

  const register = useCallback(async (payload) => {
    const result = await performRegister(payload);
    if (result?.hasSession && result?.user) {
      sessionEpochRef.current += 1;
      setUser(result.user);
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    sessionEpochRef.current += 1;
    await performLogout();
    setUser(null);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser((prevUser) => {
      if (!nextUser) return null;
      if (typeof nextUser === 'function') {
        return nextUser(prevUser);
      }
      return prevUser ? { ...prevUser, ...nextUser } : nextUser;
    });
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
