import axios from 'axios';

/**
 * The only module in the app allowed to import axios (Addendum D-11).
 * FE-01 plugs auth into the three extension points below:
 *   setTokenProvider(() => authStore.token)
 *   setUnauthorizedHandler(() => authStore.logout())
 *   setApiErrorMapper(fn) / use getApiError()
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

let tokenProvider = () => null;
let unauthorizedHandler = null;

export function setTokenProvider(provider) {
  tokenProvider = typeof provider === 'function' ? provider : () => null;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

axiosClient.interceptors.request.use((config) => {
  const token = tokenProvider();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && unauthorizedHandler) {
      unauthorizedHandler(error);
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
