const request = require('supertest');
const app = require('../../src/app');

describe('BE-00 walking skeleton — health', () => {
  test('AC-1: GET /api/health returns the success envelope, uptime and X-Request-Id', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        uptime: expect.any(Number),
      },
    });
    expect(response.body.data.uptime).toBeGreaterThan(0);
    expect(response.headers['x-request-id']).toMatch(/^req_[A-Za-z0-9]+$/);
    expect(response.headers['content-type']).toMatch(/application\/json/);
  });
});
