import { afterEach, describe, expect, it, vi } from 'vitest';
import axiosClient, {
  setPasswordChangeRequiredHandler,
  setTokenProvider,
  setUnauthorizedHandler,
} from '../api/axiosClient';

function failingAdapter(status, code) {
  return async (config) => {
    const error = new Error(code);
    error.config = config;
    error.response = {
      status,
      data: { success: false, error: { code, message: 'Request failed' } },
    };
    throw error;
  };
}

function okAdapter(config) {
  return Promise.resolve({
    data: { success: true, data: null },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
}

afterEach(() => {
  setTokenProvider(null);
  setUnauthorizedHandler(null);
  setPasswordChangeRequiredHandler(null);
});

describe('Axios interceptors (AC-6)', () => {
  it('[AC-6] injects the current bearer token', async () => {
    setTokenProvider(() => 'session-token');

    const response = await axiosClient.get('/probe', { adapter: okAdapter });

    expect(response.config.headers.Authorization).toBe('Bearer session-token');
  });

  it('[AC-6] clears the session on a 401 from a protected call', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(
      axiosClient.get('/tickets', { adapter: failingAdapter(401, 'AUTH_TOKEN_EXPIRED') })
    ).rejects.toThrow();

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('[AC-6] keeps a rejected login inline instead of clearing the session', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(
      axiosClient.post('/auth/login', {}, { adapter: failingAdapter(401, 'AUTH_INVALID_CREDENTIALS') })
    ).rejects.toThrow();

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('[AC-6] routes AUTH_PASSWORD_CHANGE_REQUIRED to the password-change handler', async () => {
    const onPasswordChangeRequired = vi.fn();
    setPasswordChangeRequiredHandler(onPasswordChangeRequired);

    await expect(
      axiosClient.get('/tickets', { adapter: failingAdapter(403, 'AUTH_PASSWORD_CHANGE_REQUIRED') })
    ).rejects.toThrow();

    expect(onPasswordChangeRequired).toHaveBeenCalledTimes(1);
  });
});
