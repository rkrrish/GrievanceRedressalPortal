const request = require('supertest');
const app = require('../../src/app');
const spec = require('../../src/docs/openapi');

function collectRefs(value, refs = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs);
    return refs;
  }
  if (value && typeof value === 'object') {
    if (typeof value.$ref === 'string') refs.push(value.$ref);
    for (const item of Object.values(value)) collectRefs(item, refs);
  }
  return refs;
}

function resolvePointer(document, pointer) {
  const parts = pointer
    .slice(2)
    .split('/')
    .map((part) => decodeURIComponent(part).replace(/~1/g, '/').replace(/~0/g, '~'));

  let node = document;
  for (const part of parts) {
    if (node == null || !Object.prototype.hasOwnProperty.call(node, part)) return undefined;
    node = node[part];
  }
  return node;
}

describe('OpenAPI documentation', () => {
  test('AC-1: GET /api/docs/ serves the Swagger UI without authentication', async () => {
    const response = await request(app).get('/api/docs/');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('Resolve-with-0 API Docs');
    expect(response.text).toContain('swagger-ui-bundle.js');
    expect(response.text).toContain('swagger-ui-init.js');
  });

  test('AC-2: GET /api/docs/openapi.json returns the versioned contract', async () => {
    const response = await request(app).get('/api/docs/openapi.json');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      openapi: '3.0.3',
      info: { title: 'Resolve-with-0 — Grievance Redressal API' },
    });
    expect(response.body.paths).toHaveProperty('/api/health');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/login');
    expect(response.body.paths).toHaveProperty('/api/v1/tickets');
    expect(response.body.components.securitySchemes).toHaveProperty('bearerAuth');
  });

  test('AC-3: every internal $ref in the published contract resolves', async () => {
    const refs = [...new Set(collectRefs(spec))];

    expect(refs.length).toBeGreaterThan(0);
    for (const pointer of refs) {
      expect(pointer.startsWith('#/components/')).toBe(true);
      expect(resolvePointer(spec, pointer)).toBeDefined();
    }
  });

  test('AC-4: Swagger UI static assets are served by the same router', async () => {
    const css = await request(app).get('/api/docs/swagger-ui.css');
    const js = await request(app).get('/api/docs/swagger-ui-bundle.js');

    expect(css.status).toBe(200);
    expect(css.headers['content-type']).toMatch(/text\/css/);
    expect(js.status).toBe(200);
    expect(js.headers['content-type']).toMatch(/javascript/);
  });
});
