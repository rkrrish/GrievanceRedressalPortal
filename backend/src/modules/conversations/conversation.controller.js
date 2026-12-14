/**
 * Conversations HTTP controller (BE-11/BE-12). Thin: parse → service → envelope.
 *
 * No controller writes an error response; AppError instances are serialized by
 * the central error middleware. The download handler is the one binary response
 * (a streamed file, not a JSON envelope).
 */
const fs = require('fs');
const logger = require('../../shared/logger');
const { NotFoundError } = require('../../shared/AppError');
const { parsePagination } = require('../../shared/pagination');
const { ok, paginated } = require('../../shared/response');
const conversations = require('./conversation.service');
const { toMessage } = require('./conversation.dto');

async function postMessage(req, res) {
  const { message, ticketStatus, requesterId } = await conversations.postMessage(
    req.user,
    req.params.ticketId,
    req.body,
    { requestId: req.id }
  );

  return ok(
    res,
    {
      message: toMessage(message, { viewerRole: req.user.role, requesterId }),
      ticketStatus,
    },
    undefined,
    201
  );
}

async function listMessages(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { items, total, requesterId } = await conversations.listMessages(
    req.user,
    req.params.ticketId,
    { skip, limit }
  );

  return paginated(
    res,
    items.map((message) => toMessage(message, { viewerRole: req.user.role, requesterId })),
    { page, limit, total }
  );
}

function contentDisposition(originalName) {
  const name = String(originalName || 'attachment');
  // Header-injection / quoting safety; the UTF-8 form carries the real name.
  const fallback = name
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\/]/g, '_')
    .replace(/[\r\n]/g, ' ');

  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

async function uploadAttachments(req, res) {
  const attachments = await conversations.uploadAttachments(
    req.user,
    req.params.ticketId,
    req.files,
    { isInternal: req.body ? req.body.isInternal : undefined },
    { requestId: req.id }
  );

  return ok(res, attachments, undefined, 201);
}

async function downloadAttachment(req, res, next) {
  const { attachment, filePath } = await conversations.openForDownload(
    req.user,
    req.params.attachmentId,
    { requestId: req.id }
  );

  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader('Content-Disposition', contentDisposition(attachment.originalName));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', attachment.sizeBytes);

  const stream = fs.createReadStream(filePath);
  stream.on('error', (error) => {
    // The existence check already ran; this only covers a race with deletion.
    logger.error('Attachment stream failed.', {
      requestId: req.id,
      attachmentId: String(attachment._id),
      error,
    });
    if (!res.headersSent) {
      return next(new NotFoundError('Attachment file not found.'));
    }
    return res.destroy(error);
  });
  stream.pipe(res);
}

module.exports = {
  downloadAttachment,
  listMessages,
  postMessage,
  uploadAttachments,
};
