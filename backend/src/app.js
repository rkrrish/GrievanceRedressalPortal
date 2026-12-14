/**
 * Express application assembly (BE-00 request pipeline):
 *   requestId → helmet → cors → API docs → global rate limit → JSON parse
 *   → routers → not-found → error handler.
 *
 * `createApp({ extraRouter })` is exported for tests so a dummy validated route
 * can prove the middleware chain without adding test-only routes to production.
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const env = require('./config/env');
const requestId = require('./middlewares/requestId');
const { globalLimiter } = require('./middlewares/rateLimit');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/error');
const docs = require('./docs');
const { router: v1Router, healthRouter } = require('./routes/v1');

function createApp({ extraRouter } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );
  // Kept before the limiter so the UI/assets do not consume API quota.
  app.use('/api/docs', docs.router);

  app.use(globalLimiter);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.use('/api', healthRouter);
  app.use('/api/v1', v1Router);

  if (extraRouter) {
    app.use('/api/v1/__test__', extraRouter);
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

module.exports = app;
module.exports.createApp = createApp;
