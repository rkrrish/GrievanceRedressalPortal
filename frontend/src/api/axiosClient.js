import axios from 'axios';

/**
 * The only module in the app allowed to import axios (Addendum D-11).
 * Auth plugs into the extension points below:
 *   setTokenProvider(() => token)
 *   setUnauthorizedHandler(() => clearSession())
 *   setPasswordChangeRequiredHandler(() => forcePasswordChange())
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

let tokenProvider = () => null;
let unauthorizedHandler = null;
let passwordChangeRequiredHandler = null;

export function setTokenProvider(provider) {
  tokenProvider = typeof provider === 'function' ? provider : () => null;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function setPasswordChangeRequiredHandler(handler) {
  passwordChangeRequiredHandler = typeof handler === 'function' ? handler : null;
}

axiosClient.interceptors.request.use((config) => {
  const token = tokenProvider();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** True when the failed request is the login call itself. */
export function isLoginRequest(config) {
  const url = typeof config?.url === 'string' ? config.url.split('?')[0] : '';
  return url.endsWith('/auth/login');
}

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.error?.code;

    if (status === 401) {
      // A rejected login is an inline form error, never a session expiry.
      const rejectedLogin = isLoginRequest(error.config) && code === 'AUTH_INVALID_CREDENTIALS';
      if (!rejectedLogin && unauthorizedHandler) {
        unauthorizedHandler(error);
      }
    } else if (status === 403 && code === 'AUTH_PASSWORD_CHANGE_REQUIRED') {
      if (passwordChangeRequiredHandler) {
        passwordChangeRequiredHandler(error);
      }
    }

    return Promise.reject(error);
  }
);

/** Return `data` from the standard `{ success, data, meta }` envelope. */
export function unwrapData(response) {
  return response?.data?.data;
}

/** Return `{ items, meta }` from a paginated success envelope. */
export function unwrapList(response) {
  return {
    items: response?.data?.data ?? [],
    meta: response?.data?.meta ?? null,
  };
}

/** Normalise an axios failure into the backend error envelope shape. */
export function getApiError(error) {
  const envelope = error?.response?.data?.error;
  if (envelope) return envelope;
  return {
    code: 'NETWORK_ERROR',
    message: error?.message || 'Unable to reach the server. Check your connection and try again.',
    details: [],
  };
}

export default axiosClient;
