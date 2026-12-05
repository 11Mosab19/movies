import { clearAccessToken, getAccessToken } from '../../../shared/utils/storage.js';
import { authApi } from '../api/authApi.js';

let bootstrapPromise = null;

export function restoreAuthSession() {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      await authApi.refresh();
      if (!getAccessToken()) {
        clearAccessToken();
        return null;
      }

      const currentUser = await authApi.getCurrentUser();
      if (!currentUser) {
        clearAccessToken();
        return null;
      }

      return currentUser;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

export async function performLogin(credentials) {
  const session = await authApi.login(credentials);
  if (session.user) {
    return session;
  }

  if (session.accessToken) {
    const currentUser = await authApi.getCurrentUser();
    return { ...session, user: currentUser };
  }

  return session;
}

export async function performRegister(payload) {
  const result = await authApi.register(payload);
  if (result.hasSession && !result.user) {
    const currentUser = await authApi.getCurrentUser();
    return { ...result, user: currentUser };
  }
  return result;
}

export async function performLogout() {
  try {
    await authApi.logout();
  } catch {
    // Always clear local in-memory state even if logout request fails
  } finally {
    clearAccessToken();
  }
}
