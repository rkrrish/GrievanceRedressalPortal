import { afterEach, describe, expect, it, vi } from 'vitest';
import axiosClient, {
  API_BASE_URL,
  getApiError,
  setTokenProvider,
  setUnauthorizedHandler,
  unwrapData,
  unwrapList,
} from '../api/axiosClient';

function okResponse(data) {
  return {
    data: {
      success: true,
      data,
      meta: data.meta,
    },
  };
}

afterEach(() => {
  setTokenProvider(null);
  setUnauthorizedHandler(null);
});

describe('axios client skeleton', () => {
  it('defaults the base URL to /api/v1', () => {
    expect(API_BASE_URL).toBe('/api/v1');
  });

  it('unwraps success and paginated envelopes', () => {
    expect(unwrapData(okResponse({ id: '1' }))).toEqual({ id: '1' });
    expect(unwrapList(okResponse([{ id: '1' }]))).toEqual({
      items: [{ id: '1' }],
      meta: null,
    });
    expect(unwrapList(okResponse([{ id: '1' }]))).toEqual({ items: [{ id: '1' }], meta: null });
  });

  it('injects a bearer token from the provider extension point', async () => {
    setTokenProvider(() => 'test-token');

    const response = await axiosClient.get('/probe', {
      adapter: async (config) => ({
        data: { success: true, data: null },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }),
    });

    expect(response.config.headers.Authorization).toBe('Bearer test-token');
  });

  it('calls the 401 handler and normalises API errors', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(
      axiosClient.get('/probe', {
        adapter: async (config) => {
          const error = new Error('Unauthorized');
          error.config = config;
          error.response = {
            status: 401,
            data: { success: false, error: { code: 'AUTH_INVALID_CREDENTIALS', message: 'No' } },
          };
          throw error;
        },
      })
    ).rejects.toThrow('Unauthorized');

    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    const normalised = getApiError({
      response: {
        data: { error: { code: 'VALIDATION_ERROR', message: 'Bad input', details: [] } },
      },
    });
    expect(normalised.code).toBe('VALIDATION_ERROR');

    expect(getApiError(new Error('offline'))).toMatchObject({
      code: 'NETWORK_ERROR',
      message: 'offline',
    });
  });
});
