// Override the global limiter before the app/env modules are loaded.
process.env.RATE_LIMIT_MAX = '2';
process.env.RATE_LIMIT_WINDOW_MS = '60000';

const request = require('supertest');
const app = require('../../src/app');

describe('BE-00 global rate limit', () => {
  test('AC-6: exceeding the env-configured limit returns a 429 envelope', async () => {
    const first = await request(app).get('/api/health');
    const second = await request(app).get('/api/health');
    const third = await request(app).get('/api/health');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body.success).toBe(false);
    expect(third.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(third.body.error.requestId).toBeTruthy();
    expect(third.body.error.requestId).toBe(third.headers['x-request-id']);
    expect(Object.keys(third.headers).some((key) => key.includes('ratelimit'))).toBe(true);
  });
});
