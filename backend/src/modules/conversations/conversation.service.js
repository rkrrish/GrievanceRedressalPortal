/**
 * Conversations service — messages part (BE-11, ADD D-09/D-13/D-14.5/D-19/D-20).
 *
 * Uses only the tickets public interface (`loadTicketForUser`, `getPolicy`,
 * `transition`) for ticket state; the message collection lives here. Services
 * never touch req/res.
 *
 * Write order follows D-09: the message is appended first (the user's primary
 * action), then the optional auto-resume CAS, then the audit row. Failures after
 * the message insert are logged with the requestId; there is no rollback in the
 * prototype.
 */
const fs = require('fs');
const path = require('path');

const logger = require('../../shared/logger');
const env = require('../../config/env');
const {
  AppError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} = require('../../shared/AppError');
const { COMPLAINANT_ROLES } = require('../../constants/roles');
const { TICKET_STATUSES } = require('../../constants/ticketStatus');
const audit = require('../audit');
const tickets = require('../tickets');
const { Attachment } = require('./attachment.model');
const { toAttachment } = require('./conversation.dto');
const { TicketMessage } = require('./ticketMessage.model');

const SENDER_POPULATE = Object.freeze({ path: 'senderId', select: 'name designation role' });
const UPLOADER_POPULATE = Object.freeze({
  path: 'uploadedById',
  select: 'name designation role',
});

function requesterIdOf(ticket) {
  const value = ticket?.requesterId;
  if (value == null) return null;
  if (typeof value === 'object') return String(value._id ?? value.id);
  return String(value);
}

/**
 * Post a public reply or internal note on a ticket (D-13/D-20).
 *
 * - complainants (owner): public only; `isInternal:true` is
 *   `403 INTERNAL_NOTE_FORBIDDEN`;
 * - COMMITTEE_FACULTY in the ticket's committee: public + internal;
 * - COMMITTEE_STUDENT in the ticket's committee: internal always, public only
 *   as the current assignee;
 * - ADMIN and out-of-scope callers are rejected by the access gate;
 * - a CLOSED ticket is `409 TICKET_CLOSED`;
 * - a complainant's public reply on WAITING_FOR_INFORMATION auto-resumes the
 *   ticket to IN_PROGRESS as that user (D-14.5).
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {{body: string, isInternal?: boolean}} payload validated body
 * @param {{requestId?: string}} [options]
 * @returns {Promise<{message: object, ticketStatus: string, requesterId: string}>}
 */
async function postMessage(user, ticketId, { body, isInternal } = {}, { requestId } = {}) {
  const ticket = await tickets.loadTicketForUser(user, ticketId);
  const policy = tickets.getPolicy();
  const internal = isInternal === true;

  const decision = policy.evaluateMessage(user, ticket, internal);
  if (!decision.ok) {
    throw new AppError(decision.code, undefined, decision.message);
  }

  const now = new Date();
  const message = await TicketMessage.create({
    ticketId: ticket._id,
    senderId: user._id,
    senderRole: user.role,
    body: String(body).trim(),
    isInternal: internal,
  });

  // D-27: every message bumps the ticket's last activity, even without a
  // status change. `loadTicketForUser` returns the live document; only this
  // field is modified, so the save issues a single `$set`.
  ticket.lastActivityAt = now;
  await ticket.save();

  let ticketStatus = ticket.status;

  if (policy.shouldAutoResume(user, ticket, internal)) {
    try {
      const resumed = await tickets.transition(
        user,
        ticketId,
        { toStatus: TICKET_STATUSES.IN_PROGRESS },
        { requestId }
      );
      ticketStatus = resumed.status;
    } catch (error) {
      // Lost the CAS race (e.g. faculty resumed manually at the same time):
      // the message is already stored, so report the freshest status instead of
      // failing the request and inviting a duplicate retry.
      if (!error || !error.isOperational) throw error;
      logger.error('Auto-resume failed after message post (no rollback in prototype).', {
        requestId: requestId || null,
        ticketId: String(ticket._id),
        error,
      });
      ticketStatus = (await tickets.loadTicketForUser(user, ticketId)).status;
    }
  }

  // D-18: message audits carry ids/flags only, never the body.
  await audit.record({
    actor: user,
    actorRole: user.role,
    action: 'MESSAGE_POSTED',
    targetType: 'TICKET',
    targetId: ticket._id,
    metadata: { messageId: String(message._id), isInternal: internal },
  });

  await message.populate(SENDER_POPULATE);

  return {
    message: message.toObject(),
    ticketStatus,
    requesterId: requesterIdOf(ticket),
  };
}

/**
 * List a ticket's messages ascending by `createdAt` (BE-11 AC-6, D-25).
 *
 * Complainants get a database-level `isInternal:false` filter (D-19) so
 * internal notes can never leak; committee callers see every message. ADMIN is
 * rejected by the access gate (D-12).
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {{skip?: number, limit?: number}} pagination
 * @returns {Promise<{items: object[], total: number, requesterId: string}>}
 */
async function listMessages(user, ticketId, { skip = 0, limit = 20 } = {}) {
  const ticket = await tickets.loadTicketForUser(user, ticketId);

  const filter = { ticketId: ticket._id };
  if (COMPLAINANT_ROLES.includes(user.role)) {
    filter.isInternal = false;
  }

  const [items, total] = await Promise.all([
    TicketMessage.find(filter)
      .populate(SENDER_POPULATE)
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TicketMessage.countDocuments(filter),
  ]);

  return { items, total, requesterId: requesterIdOf(ticket) };
}

/**
 * Resolve the D-20 `isInternal` multipart field.
 *
 * @param {string|boolean|undefined} value
 * @returns {boolean}
 * @throws {ValidationError} for anything other than true/false
 */
function parseIsInternal(value) {
  if (value === undefined || value === null || value === '') return false;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;

  throw new ValidationError('isInternal must be true or false.', [
    { field: 'isInternal', message: 'isInternal must be "true" or "false".' },
  ]);
}

/**
 * D-20 storagePath: relative to UPLOAD_DIR with forward slashes
 * (`YYYY/MM/<uuid>.<ext>`).
 *
 * @param {{path: string}} file multer file
 * @returns {string}
 */
function storagePathFor(file) {
  const root = path.resolve(env.UPLOAD_DIR);
  return path.relative(root, path.resolve(file.path)).split(path.sep).join('/');
}

async function removeFiles(files = []) {
  await Promise.all(
    files
      .filter((file) => file && file.path)
      .map((file) => fs.promises.unlink(file.path).catch(() => undefined))
  );
}

/**
 * Upload 1–3 attachments to a ticket (BE-12, ADD D-20, spec 03 §3.2.4).
 *
 * Permissions come from `tickets.getPolicy().canUpload`: owner complainant,
 * COMMITTEE_FACULTY of the ticket's committee, COMMITTEE_STUDENT only when
 * assigned. A CLOSED ticket is `409 TICKET_CLOSED`; a complainant asking for
 * `isInternal` is `403 INTERNAL_NOTE_FORBIDDEN`. On any failure after multer
 * wrote the files (permission, DB, audit) the files are deleted and nothing is
 * left on disk (D-20/G-18).
 *
 * @param {object} user fresh request user
 * @param {string} ticketId
 * @param {Array<object>} files multer files from `uploadFiles`
 * @param {{isInternal?: string|boolean}} payload raw multipart fields
 * @param {{requestId?: string}} [options]
 * @returns {Promise<object[]>} Attachment DTOs
 */
async function uploadAttachments(user, ticketId, files = [], { isInternal } = {}, { requestId } = {}) {
  const uploaded = Array.isArray(files) ? files : [];
  const created = [];

  try {
    if (uploaded.length === 0) {
      throw new ValidationError('At least one file is required.', [
        { field: 'files', message: 'Attach 1–3 PDF, JPEG or PNG files.' },
      ]);
    }

    const ticket = await tickets.loadTicketForUser(user, ticketId);

    if (ticket.status === TICKET_STATUSES.CLOSED) {
      throw new AppError('TICKET_CLOSED');
    }

    const internal = parseIsInternal(isInternal);

    if (internal && COMPLAINANT_ROLES.includes(user.role)) {
      throw new ForbiddenError('INTERNAL_NOTE_FORBIDDEN');
    }

    if (!tickets.getPolicy().canUpload(user, ticket)) {
      throw new ForbiddenError('RBAC_FORBIDDEN');
    }

    const now = new Date();

    for (const file of uploaded) {
      created.push(
        await Attachment.create({
          ticketId: ticket._id,
          messageId: null,
          uploadedById: user._id,
          originalName: String(file.originalname || file.filename).slice(0, 255),
          storedName: file.filename,
          storagePath: storagePathFor(file),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          isInternal: internal,
        })
      );
    }

    // D-27: an attachment bumps the ticket's last activity.
    ticket.lastActivityAt = now;
    await ticket.save();

    // D-18/D.5: attachment audits carry ids/flags only.
    await audit.record({
      actor: user,
      actorRole: user.role,
      action: 'ATTACHMENT_UPLOADED',
      targetType: 'TICKET',
      targetId: ticket._id,
      metadata: {
        attachmentIds: created.map((attachment) => String(attachment._id)),
        isInternal: internal,
      },
    });

    await Attachment.populate(created, UPLOADER_POPULATE);

    return created.map((attachment) =>
      toAttachment(attachment, { viewerRole: user.role })
    );
  } catch (error) {
    if (created.length > 0) {
      await Attachment.deleteMany({ _id: { $in: created.map((item) => item._id) } }).catch(
        (cleanupError) => {
          logger.error('Attachment metadata cleanup failed after upload error.', {
            requestId: requestId || null,
            error: cleanupError,
          });
        }
      );
    }

    await removeFiles(uploaded);
    throw error;
  }
}

/**
 * List a ticket's attachments visible to the caller (BE-12 AC-6, D-19/D-20).
 *
 * Complainants get a database-level `isInternal:false` filter so internal
 * evidence can never leak; committee callers see every attachment in their
 * committee scope (the access gate already ran in `tickets.getById`).
 *
 * @param {object} user fresh request user
 * @param {object} ticket loaded ticket document
 * @returns {Promise<object[]>} Attachment DTOs
 */
async function listVisibleAttachments(user, ticket) {
  if (!user || !ticket) return [];

  const filter = { ticketId: ticket._id ?? ticket };
  if (COMPLAINANT_ROLES.includes(user.role)) {
    filter.isInternal = false;
  }

  const attachments = await Attachment.find(filter)
    .populate(UPLOADER_POPULATE)
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  return attachments.map((attachment) =>
    toAttachment(attachment, { viewerRole: user.role })
  );
}

/**
 * Authorize and locate an attachment for streaming (BE-12 AC-4, D-12/D-20).
 *
 * Auth + ticket access are enforced through `tickets.loadTicketForUser`;
 * internal attachments are `403 INTERNAL_NOTE_FORBIDDEN` for complainants. A
 * missing file on disk is a logged `404 RESOURCE_NOT_FOUND`.
 *
 * @param {object} user fresh request user
 * @param {string} attachmentId
 * @param {{requestId?: string}} [options]
 * @returns {Promise<{attachment: object, filePath: string}>}
 */
async function openForDownload(user, attachmentId, { requestId } = {}) {
  const attachment = await Attachment.findById(attachmentId)
    .select('+storagePath')
    .populate(UPLOADER_POPULATE);

  if (!attachment) {
    throw new NotFoundError('Attachment not found.');
  }

  await tickets.loadTicketForUser(user, attachment.ticketId);

  if (attachment.isInternal && COMPLAINANT_ROLES.includes(user.role)) {
    throw new ForbiddenError('INTERNAL_NOTE_FORBIDDEN');
  }

  // `storagePath` is server-generated, but never let a tampered row escape the
  // upload root (path-traversal defence in depth).
  const root = path.resolve(env.UPLOAD_DIR);
  const filePath = path.resolve(root, attachment.storagePath);

  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    logger.error('Attachment storagePath escapes UPLOAD_DIR.', {
      requestId: requestId || null,
      attachmentId: String(attachment._id),
    });
    throw new NotFoundError('Attachment file not found.');
  }

  if (!fs.existsSync(filePath)) {
    logger.error('Attachment file missing on disk.', {
      requestId: requestId || null,
      attachmentId: String(attachment._id),
      storagePath: attachment.storagePath,
    });
    throw new NotFoundError('Attachment file not found.');
  }

  return { attachment, filePath };
}

module.exports = {
  listMessages,
  listVisibleAttachments,
  openForDownload,
  postMessage,
  uploadAttachments,
};
