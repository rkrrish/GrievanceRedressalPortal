/**
 * Swagger UI for the API contract.
 *
 * Mounted at `/api/docs` by `app.js` *before* the global rate limiter so loading
 * the UI and its static assets does not consume the API request budget. The
 * "Try it out" requests still go through the normal API routers, authentication
 * and rate limits.
 */
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const spec = require('./openapi');

const router = express.Router();

router.get('/openapi.json', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  return res.json(spec);
});

router.use(
  '/',
  swaggerUi.serve,
  swaggerUi.setup(spec, {
    customSiteTitle: 'Resolve-with-0 API Docs',
    swaggerOptions: {
      // The spec is embedded, so never call an external validator.
      validatorUrl: null,
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      docExpansion: 'list',
      defaultModelsExpandDepth: 1,
      tagsSorter: 'alpha',
      operationsSorter: 'method',
    },
  })
);

module.exports = {
  router,
  spec,
};
