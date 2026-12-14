/**
 * API v1 router. Later tickets mount their module routers here — this file
 * intentionally contains no business logic.
 *
 * `healthRouter` is mounted at `/api` so the public endpoint is `GET /api/health`
 * (ADD D.2). The versioned router is mounted at `/api/v1`.
 */
const express = require('express');
const { ok } = require('../../shared/response');
const audit = require('../../modules/audit');
const auth = require('../../modules/auth');
const users = require('../../modules/users');
const catalog = require('../../modules/catalog');
const tickets = require('../../modules/tickets');
const conversations = require('../../modules/conversations');
const reporting = require('../../modules/reporting');

function healthHandler(_req, res) {
  return ok(res, {
    status: 'ok',
    uptime: Number(process.uptime().toFixed(3)),
  });
}

const healthRouter = express.Router();
healthRouter.get('/health', healthHandler);

const router = express.Router();

router.use('/auth', auth.router);
router.use('/users', users.router);
router.use('/admin', users.adminRouter);
router.use('/admin', audit.adminRouter);
router.use('/admin', reporting.router);
router.use(catalog.router);
router.use(tickets.router);
router.use(conversations.router);

module.exports = {
  router,
  healthRouter,
  healthHandler,
};
