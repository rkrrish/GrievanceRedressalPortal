const express = require('express');
const { z } = require('zod');
const request = require('supertest');

const { createApp } = require('../../src/app');
const validate = require('../../src/middlewares/validate');
const { AppError } = require('../../src/shared/AppError');
const { ok } = require('../../src/shared/response');
const logger = require('../../src/shared/logger');

function buildApp() {
  const testRouter = express.Router();

  testRouter.post('/echo', validate({ body: z.object({ name: z.string().min(2) }) }), (req, res) =>
    ok(res, req.body, undefined, 201)
  );
  testRouter.get('/app-error', (_req, _res, next) =>
    next(new AppError(409, 'DUPLICATE_EMAIL', 'Email already exists.'))
  );
  testRouter.get('/boom', () => {
    throw new Error('secret internal detail that must not leak in production');
  });

  return createApp({ extraRouter: testRouter });
}

describe('BE-00 error envelopes', () => {
  const app = buildApp();

  beforeAll(() => {
    // The 500-path test intentionally throws; keep the expected log out of Jest output.
    jest.spyOn(logger, 'error').mockImplementation(() => {});
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  test('AC-2: unknown route returns 404 ROUTE_NOT_FOUND with requestId', async () => {
    const response = await request(app).get('/api/v1/definitely-not-a-route');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(response.body.error.requestId).toBe(response.headers['x-request-id']);
    expect(response.body.error).not.toHaveProperty('stack');
  });

  test('AC-3: malformed JSON returns 400 MALFORMED_JSON', async () => {
    const response = await request(app)
      .post('/api/v1/__test__/echo')
      .set('Content-Type', 'application/json')
      .send('{"name":');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('MALFORMED_JSON');
    expect(response.body.error.requestId).toBeTruthy();
  });

  test('AC-3: validated dummy route returns 400 VALIDATION_ERROR with details[]', async () => {
    const response = await request(app).post('/api/v1/__test__/echo').send({ name: 'x' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'name',
          message: expect.any(String),
        }),
      ])
    );
  });

  test('AC-3: validated dummy route returns parsed data on success', async () => {
    const response = await request(app).post('/api/v1/__test__/echo').send({ name: 'Aarav' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ success: true, data: { name: 'Aarav' } });
  });

  test('AC-4: thrown AppError maps to its status/code/message', async () => {
    const response = await request(app).get('/api/v1/__test__/app-error');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_EMAIL');
    expect(response.body.error.message).toBe('Email already exists.');
    expect(response.body.error.requestId).toBeTruthy();
  });

  test('AC-4: unexpected Error maps to 500 INTERNAL_SERVER_ERROR and hides details in production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;

    try {
      process.env.NODE_ENV = 'test';
      const devResponse = await request(app).get('/api/v1/__test__/boom');
      expect(devResponse.status).toBe(500);
      expect(devResponse.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(devResponse.body.error.message).toBe('An unexpected error occurred.');
      expect(devResponse.body.error.message).not.toContain('secret internal detail');

      process.env.NODE_ENV = 'production';
      const prodResponse = await request(app).get('/api/v1/__test__/boom');
      expect(prodResponse.status).toBe(500);
      expect(prodResponse.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(prodResponse.body.error).not.toHaveProperty('stack');
      expect(JSON.stringify(prodResponse.body)).not.toContain('secret internal detail');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });
});
