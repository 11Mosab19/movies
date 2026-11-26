const TOKEN_KEY = 'movies_access_token';
const USER_KEY = 'movies_user';

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // Storage may be unavailable in restricted contexts
  }
}

export function removeToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  try {
    if (user) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
}

export function removeStoredUser() {
  try {
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthStorage() {
  removeToken();
  removeStoredUser();
}
