import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AUTH_EVENTS } from '../../../shared/utils/constants.js';
import { clearAccessToken } from '../../../shared/utils/storage.js';
import { AuthContext } from './AuthContext.js';
import {
  performLogin,
  performLogout,
  performRegister,
  restoreAuthSession,
} from './authSession.js';

function commitStateSync(updater) {
  if (typeof document !== 'undefined' && typeof flushSync === 'function') {
    flushSync(updater);
    return;
  }
  updater();
}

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
    const requestEpoch = ++sessionEpochRef.current;
    const session = await performLogin(credentials);
    const nextUser =
      session?.user ??
      (session?.accessToken
        ? { id: null, role: null, full_name: '', name: '', email: '' }
        : null);

    if (nextUser && sessionEpochRef.current === requestEpoch) {
      commitStateSync(() => {
        setUser(nextUser);
      });
    }
    return session;
  }, []);

  const register = useCallback(async (payload) => {
    const requestEpoch = sessionEpochRef.current;
    const result = await performRegister(payload);
    if (result?.hasSession) {
      const nextUser =
        result?.user ??
        (result?.accessToken
          ? { id: null, role: null, full_name: '', name: '', email: '' }
          : null);
      if (nextUser && sessionEpochRef.current === requestEpoch) {
        sessionEpochRef.current += 1;
        commitStateSync(() => {
          setUser(nextUser);
        });
      }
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
