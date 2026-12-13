/**
 * API v1 router. Later tickets mount their module routers here — this file
 * intentionally contains no business logic.
 *
 * `healthRouter` is mounted at `/api` so the public endpoint is `GET /api/health`
 * (ADD D.2). The versioned router is mounted at `/api/v1`.
 */
const express = require('express');
const { ok } = require('../../shared/response');

function healthHandler(_req, res) {
  return ok(res, {
    status: 'ok',
    uptime: Number(process.uptime().toFixed(3)),
  });
}

const healthRouter = express.Router();
healthRouter.get('/health', healthHandler);

const router = express.Router();

module.exports = {
  router,
  healthRouter,
  healthHandler,
};
