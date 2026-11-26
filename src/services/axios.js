import axios from 'axios';
import { API_BASE_URL, AUTH_EVENTS } from '../shared/utils/constants.js';
import { extractErrorMessage } from '../shared/utils/formatters.js';
import { clearAuthStorage, getToken } from '../shared/utils/storage.js';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || '');
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthEndpoint) {
      clearAuthStorage();
      window.dispatchEvent(new CustomEvent(AUTH_EVENTS.UNAUTHORIZED));
    }

    if (error && typeof error === 'object') {
      error.userMessage = extractErrorMessage(error);
    }

    return Promise.reject(error);
  }
);

export default api;
