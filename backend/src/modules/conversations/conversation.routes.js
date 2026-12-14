/**
 * Conversation routes (BE-11, spec 03 §3.2.4 + ADD D.2/D-20).
 *
 * Mounted at the API v1 root because the public paths are
 * `/tickets/:ticketId/messages`. Scope and role checks live in the service
 * (via the tickets access gate and policy); `authenticate` is the only
 * middleware-level guard. There is intentionally no update/delete route: the
 * message collection is append-only (D-08).
 */
const express = require('express');
const asyncHandler = require('../../shared/asyncHandler');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const { paginationSchema } = require('../../shared/pagination');
const {
  attachmentParamsSchema,
  attachmentTicketParamsSchema,
  messageParamsSchema,
  postMessageBodySchema,
} = require('./conversation.schemas');
const { uploadFiles } = require('./upload.middleware');
const controller = require('./conversation.controller');

const router = express.Router();

router.get(
  '/tickets/:ticketId/messages',
  authenticate,
  validate({ params: messageParamsSchema, query: paginationSchema }),
  asyncHandler(controller.listMessages)
);

router.post(
  '/tickets/:ticketId/messages',
  authenticate,
  validate({ params: messageParamsSchema, body: postMessageBodySchema }),
  asyncHandler(controller.postMessage)
);

router.post(
  '/tickets/:ticketId/attachments',
  authenticate,
  validate({ params: attachmentTicketParamsSchema }),
  uploadFiles,
  asyncHandler(controller.uploadAttachments)
);

router.get(
  '/attachments/:attachmentId',
  authenticate,
  validate({ params: attachmentParamsSchema }),
  asyncHandler(controller.downloadAttachment)
);

module.exports = {
  router,
};
