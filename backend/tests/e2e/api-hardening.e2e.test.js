/**
 * BE-14 API hardening proofs.
 *
 *  - Route-guard enumeration: walk the real Express router stack and fail on
 *    any route without an explicit auth guard, except the intentionally public
 *    endpoints (`GET /api/health`, `POST /api/v1/auth/login`) and the API
 *    documentation (`/api/docs…`, public in this prototype).
 *  - Helmet/CORS headers stay enabled.
 *  - Error responses never leak a stack trace or raw error text.
 *  - Uploaded files are not reachable through any static route.
 */
const express = require('express');
const request = require('supertest');

const app = require('../../src/app');
const { createApp } = require('../../src/app');
const logger = require('../../src/shared/logger');

const PUBLIC_ROUTES = new Set(['GET /api/health', 'POST /api/v1/auth/login']);

// Swagger UI and its machine-readable contract are deliberately public in this
// prototype; they expose no data without a bearer token. Gate or disable them
// at the reverse proxy in a production deployment.
const PUBLIC_PREFIXES = ['/api/docs'];

function isPublicRoute(route) {
  if (PUBLIC_ROUTES.has(routeKey(route))) return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => route.path === prefix || route.path.startsWith(`${prefix}/`)
  );
}

/**
 * Recover the mount path Express keeps only as a RegExp on a router layer.
 * Every mount in this app is a plain literal path (`/api`, `/api/v1`,
 * `/auth`, `/users`, `/admin` or `/`).
 *
 * @param {object} layer Express Layer with `name === 'router'`
 * @returns {string}
 */
function mountPath(layer) {
  const { regexp } = layer;
  if (!regexp || regexp.fast_slash) return '';

  let source = regexp.source;
  if (source.startsWith('^')) source = source.slice(1);
  source = source.replace(/\\\/\?\(\?=\\\/\|\$\)$/, '');
  source = source.replace(/\\\//g, '/');

  if (source === '' || source === '/') return '';
  return source.replace(/\/$/, '');
}

/**
 * Depth-first walk of the Express 4 router stack, carrying the guards applied
 * so far. In Express 4, `router.use(fn)` layers have no `route`; mounted
 * routers expose their stack through `layer.handle.stack`.
 *
 * @param {object} router
 * @param {string} [prefix]
 * @param {{auth: boolean, role: boolean}} [inherited]
 * @param {Array} [routes]
 * @returns {Array<{method: string, path: string, auth: boolean, role: boolean}>}
 */
function collectRoutes(router, prefix = '', inherited = { auth: false, role: false }, routes = []) {
  const guard = { ...inherited };

  for (const layer of router.stack) {
    if (layer.route) {
      const handlerNames = layer.route.stack.map((item) => item.name);
      const routeGuard = {
        auth: guard.auth || handlerNames.includes('authenticate'),
        role: guard.role || handlerNames.includes('requireRoleRequest'),
      };

      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (!enabled) continue;
        routes.push({
          method: method.toUpperCase(),
          path: `${prefix}${layer.route.path}`,
          ...routeGuard,
        });
      }
      continue;
    }

    if (layer.name === 'router') {
      collectRoutes(layer.handle, `${prefix}${mountPath(layer)}`, guard, routes);
      continue;
    }

    if (layer.name === 'authenticate') guard.auth = true;
    if (layer.name === 'requireRoleRequest') guard.role = true;
  }

  return routes;
}

function routeKey(route) {
  return `${route.method} ${route.path}`;
}

describe('BE-14 API hardening', () => {
  test('AC-2: every route has an explicit auth guard except /health and /auth/login', () => {
    const routes = collectRoutes(app._router);

    // Guard against a silently-empty traversal.
    expect(routes.length).toBeGreaterThanOrEqual(28);

    const keys = routes.map(routeKey);
    for (const publicRoute of PUBLIC_ROUTES) {
      expect(keys).toContain(publicRoute);
    }

    const unguarded = routes.filter((route) => !route.auth && !isPublicRoute(route));
    expect(unguarded.map(routeKey)).toEqual([]);

    // Nothing is mounted outside the versioned API except the health probe and
    // the public API documentation.
    const outsideV1 = routes.filter(
      (route) =>
        !route.path.startsWith('/api/v1/') &&
        routeKey(route) !== 'GET /api/health' &&
        !PUBLIC_PREFIXES.some((prefix) => route.path.startsWith(prefix))
    );
    expect(outsideV1.map(routeKey)).toEqual([]);
  });

  test('AC-2: role-restricted routes carry requireRole and every admin route is ADMIN-only', () => {
    const routes = collectRoutes(app._router);
    const byKey = new Map(routes.map((route) => [routeKey(route), route]));

    for (const guardedRoute of [
      'POST /api/v1/tickets',
      'GET /api/v1/committees/:committeeId/members',
      'POST /api/v1/categories',
      'PATCH /api/v1/categories/:categoryId',
    ]) {
      expect([guardedRoute, byKey.get(guardedRoute)?.role]).toEqual([guardedRoute, true]);
    }

    const adminRoutes = routes.filter((route) => route.path.startsWith('/api/v1/admin/'));
    expect(adminRoutes.length).toBeGreaterThanOrEqual(7);
    expect(adminRoutes.filter((route) => !route.role).map(routeKey)).toEqual([]);
    expect(adminRoutes.filter((route) => !route.auth).map(routeKey)).toEqual([]);
  });

  test('AC-2: Helmet headers and the CORS allowlist remain active', async () => {
    const health = await request(app).get('/api/health');

    expect(health.status).toBe(200);
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-dns-prefetch-control']).toBe('off');

    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app).get('/api/health').set('Origin', 'http://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('AC-2: error responses never include a stack trace or raw error text', async () => {
    // Operational errors (404/400) already go through the envelope.
    const notFound = await request(app).get('/api/v1/definitely-not-a-route');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(notFound.body.error).not.toHaveProperty('stack');

    const malformed = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('MALFORMED_JSON');
    expect(malformed.body.error).not.toHaveProperty('stack');

    // A genuine 500 must stay generic in every environment (BE-14 hardening).
    const probeRouter = express.Router();
    probeRouter.get('/boom', () => {
      throw new Error('secret internal detail that must never reach the client');
    });
    const probeApp = createApp({ extraRouter: probeRouter });

    const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    try {
      const boom = await request(probeApp).get('/api/v1/__test__/boom');
      expect(boom.status).toBe(500);
      expect(boom.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(boom.body.error).not.toHaveProperty('stack');
      expect(JSON.stringify(boom.body)).not.toContain('secret internal detail');
      // The stack is still logged for developers.
      expect(errorSpy).toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  test('AC-2: uploads are never served statically', async () => {
    for (const path of ['/uploads/2026/12/anything.pdf', '/api/v1/uploads/2026/12/anything.pdf']) {
      const response = await request(app).get(path);
      expect([path, response.status]).toEqual([path, 404]);
      expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
    }
  });
});
