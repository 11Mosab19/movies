import axios from 'axios';
import {
  ACCESS_TOKEN_HEADER,
  API_BASE_URL,
  AUTH_ENDPOINTS,
  AUTH_EVENTS,
} from '../shared/utils/constants.js';
import { extractErrorMessage } from '../shared/utils/formatters.js';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '../shared/utils/storage.js';

const PUBLIC_AUTH_ENDPOINTS = [
  AUTH_ENDPOINTS.LOGIN,
  AUTH_ENDPOINTS.REGISTER,
  AUTH_ENDPOINTS.REFRESH,
];
const NO_REFRESH_ENDPOINTS = [
  AUTH_ENDPOINTS.LOGIN,
  AUTH_ENDPOINTS.REGISTER,
  AUTH_ENDPOINTS.REFRESH,
  AUTH_ENDPOINTS.LOGOUT,
];

export function extractAccessTokenFromHeaders(headers) {
  if (!headers) return null;

  if (typeof headers.get === 'function') {
    const value = headers.get(ACCESS_TOKEN_HEADER);
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  for (const [key, value] of Object.entries(headers)) {
    if (
      key.toLowerCase() === ACCESS_TOKEN_HEADER &&
      typeof value === 'string' &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return null;
}

function matchesEndpoint(url, endpoints) {
  const requestUrl = String(url || '');
  return endpoints.some((endpoint) => requestUrl.includes(endpoint));
}

function setAuthorizationHeader(headers, token) {
  const target = headers ?? {};
  if (typeof target.set === 'function') {
    target.set('Authorization', `Bearer ${token}`);
  } else {
    target.Authorization = `Bearer ${token}`;
  }
  return target;
}

function dispatchUnauthorizedEvent() {
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AUTH_EVENTS.UNAUTHORIZED));
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let refreshInFlightPromise = null;

export async function refreshAccessToken({ notifyOnFailure = false } = {}) {
  if (refreshInFlightPromise) {
    return refreshInFlightPromise;
  }

  const tokenAtStart = getAccessToken();

  refreshInFlightPromise = (async () => {
    try {
      const requestConfig = { withCredentials: true };
      if (typeof api.defaults.adapter === 'function') {
        requestConfig.adapter = api.defaults.adapter;
      }

      const response = await refreshClient.post(
        AUTH_ENDPOINTS.REFRESH,
        undefined,
        requestConfig
      );

      const newToken = extractAccessTokenFromHeaders(response?.headers);
      if (!newToken) {
        throw new Error('Refresh response did not include X-Access-Token');
      }

      setAccessToken(newToken);
      return {
        accessToken: newToken,
        message: response?.data?.message ?? '',
      };
    } catch (error) {
      const tokenReplacedByNewSession = getAccessToken() !== tokenAtStart;
      if (!tokenReplacedByNewSession) {
        clearAccessToken();
      }
      if (error && typeof error === 'object') {
        error.userMessage = extractErrorMessage(error);
      }
      if (notifyOnFailure && !tokenReplacedByNewSession) {
        dispatchUnauthorizedEvent();
      }
      throw error;
    } finally {
      refreshInFlightPromise = null;
    }
  })();

  return refreshInFlightPromise;
}

api.interceptors.request.use(
  (config) => {
    if (!matchesEndpoint(config?.url, PUBLIC_AUTH_ENDPOINTS)) {
      const token = getAccessToken();
      if (token) {
        config.headers = setAuthorizationHeader(config.headers, token);
      }
    }

    if (typeof FormData !== 'undefined' && config?.data instanceof FormData) {
      if (typeof config.headers?.setContentType === 'function') {
        config.headers.setContentType(false);
      } else if (config.headers && typeof config.headers === 'object') {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
        config.headers['Content-Type'] = false;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    const nextToken = extractAccessTokenFromHeaders(response?.headers);
    if (nextToken) {
      setAccessToken(nextToken);
    }
    return response;
  },
  async (error) => {
    if (
      axios.isCancel(error) ||
      error?.code === 'ERR_CANCELED' ||
      error?.name === 'CanceledError'
    ) {
      return Promise.reject(error);
    }

    if (error && typeof error === 'object') {
      error.userMessage = extractErrorMessage(error);
    }

    const status = error?.response?.status;
    const originalRequest = error?.config;

    if (status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    if (
      originalRequest._retry ||
      matchesEndpoint(originalRequest.url, NO_REFRESH_ENDPOINTS)
    ) {
      const requestAuth =
        typeof originalRequest.headers?.get === 'function'
          ? originalRequest.headers.get('Authorization')
          : originalRequest.headers?.Authorization;
      const currentToken = getAccessToken();
      const tokenReplacedByNewSession =
        Boolean(currentToken) &&
        typeof requestAuth === 'string' &&
        requestAuth !== `Bearer ${currentToken}`;

      if (
        !tokenReplacedByNewSession &&
        (originalRequest._retry ||
          matchesEndpoint(originalRequest.url, [AUTH_ENDPOINTS.REFRESH]))
      ) {
        clearAccessToken();
        dispatchUnauthorizedEvent();
      }
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { accessToken } = await refreshAccessToken({
        notifyOnFailure: true,
      });

      if (originalRequest.signal?.aborted) {
        return Promise.reject(error);
      }

      originalRequest.headers = setAuthorizationHeader(
        originalRequest.headers,
        accessToken
      );

      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;
