import api, {
  extractAccessTokenFromHeaders,
  refreshAccessToken,
} from '../../../services/axios.js';
import { AUTH_ENDPOINTS } from '../../../shared/utils/constants.js';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../../../shared/utils/storage.js';

export function decodeAccessTokenClaims(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = globalThis.atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function normalizeUser(rawUser, accessToken = getAccessToken()) {
  const source = rawUser?.user ?? rawUser?.profile ?? rawUser ?? {};
  const claims = decodeAccessTokenClaims(accessToken);

  const id =
    source.id ??
    source.user_id ??
    claims?.user_id ??
    claims?.id ??
    claims?.sub ??
    null;
  const role = source.role ?? claims?.role ?? null;
  const fullName = source.full_name ?? source.name ?? '';
  const email = source.email ?? '';

  if (id === null && !fullName && !email) {
    return null;
  }

  return {
    ...source,
    id,
    role,
    full_name: fullName,
    name: fullName,
    email,
  };
}

export const authApi = {
  async login(credentials) {
    const response = await api.post(
      AUTH_ENDPOINTS.LOGIN,
      {
        email: credentials.email,
        password: credentials.password,
      },
      { withCredentials: true }
    );

    const accessToken = extractAccessTokenFromHeaders(response.headers);
    if (accessToken) {
      setAccessToken(accessToken);
    }

    return {
      user: normalizeUser(response.data, accessToken),
      accessToken,
    };
  },

  async register(payload) {
    const response = await api.post(
      AUTH_ENDPOINTS.REGISTER,
      {
        email: payload.email,
        password: payload.password,
        confirmation_password:
          payload.confirmation_password ?? payload.confirmPassword ?? '',
        full_name: payload.full_name ?? payload.name ?? '',
      },
      { withCredentials: true }
    );

    const accessToken = extractAccessTokenFromHeaders(response.headers);
    if (accessToken) {
      setAccessToken(accessToken);
    }

    return {
      user: normalizeUser(response.data, accessToken),
      accessToken,
      hasSession: Boolean(accessToken),
    };
  },

  async refresh() {
    return refreshAccessToken();
  },

  async getCurrentUser() {
    const response = await api.get(AUTH_ENDPOINTS.CURRENT_USER);
    return normalizeUser(response.data, getAccessToken());
  },

  async logout() {
    try {
      await api.post(AUTH_ENDPOINTS.LOGOUT, undefined, {
        withCredentials: true,
      });
    } finally {
      clearAccessToken();
    }
  },
};
