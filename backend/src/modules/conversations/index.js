/**
 * Conversations module public interface (BE-11/BE-12, ADD D-10).
 *
 * Other modules import only this file. `router` owns the message and
 * attachment endpoints; `postMessage`/`listMessages` are the message services
 * and `uploadAttachments`/`openForDownload`/`listVisibleAttachments` the
 * attachment services. `tickets.getById` calls `listVisibleAttachments` to
 * embed the visibility-filtered list in the detail DTO (BE-12).
 */
const {
  listMessages,
  listVisibleAttachments,
  openForDownload,
  postMessage,
  uploadAttachments,
} = require('./conversation.service');
const { router } = require('./conversation.routes');

module.exports = {
  listMessages,
  listVisibleAttachments,
  openForDownload,
  postMessage,
  uploadAttachments,
  router,
};
