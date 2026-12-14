import axiosClient, { unwrapData, unwrapList } from './axiosClient';
import { listCommittees } from './catalog.api';

/**
 * Admin resource wrappers (FE-09/FE-10). Uses the shared axios client only;
 * pages never import axios (Addendum D-11). User endpoints are BE-04's ADMIN
 * router (`/admin/users`); category writes are BE-05's catalog router
 * (`/categories`). Response shapes follow Addendum D.1 (`AdminUser`, `Category`).
 */

/** GET /admin/users → { items: AdminUser[], meta: { page, limit, total, totalPages } } */
export async function listUsers(params = {}) {
  const response = await axiosClient.get('/admin/users', { params });
  return unwrapList(response);
}

/** POST /admin/users → AdminUser */
export async function createUser(payload) {
  const response = await axiosClient.post('/admin/users', payload);
  return unwrapData(response);
}

/** PATCH /admin/users/:userId → AdminUser */
export async function updateUser(userId, payload) {
  const response = await axiosClient.patch(`/admin/users/${userId}`, payload);
  return unwrapData(response);
}

/** POST /admin/users/:userId/reset-password → 204 No Content */
export async function resetUserPassword(userId, temporaryPassword) {
  await axiosClient.post(`/admin/users/${userId}/reset-password`, { temporaryPassword });
}

/** POST /categories → Category (ADMIN only; BE-05) */
export async function createCategory(payload) {
  const response = await axiosClient.post('/categories', payload);
  return unwrapData(response);
}

/** PATCH /categories/:categoryId → Category (ADMIN only; BE-05) */
export async function updateCategory(categoryId, payload) {
  const response = await axiosClient.patch(`/categories/${categoryId}`, payload);
  return unwrapData(response);
}

/** GET /admin/audit-logs → { items: AuditLog[], meta } (BE-13, newest first) */
export async function auditLogs(params = {}) {
  const response = await axiosClient.get('/admin/audit-logs', { params });
  return unwrapList(response);
}

/** Read a response header defensively (plain object or AxiosHeaders). */
function headerValue(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') return headers.get(name) ?? undefined;
  const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name);
  return key ? headers[key] : undefined;
}

/**
 * GET /admin/audit-logs/export?format=csv|json → { blob, filename, truncated }.
 *
 * The endpoint returns a file body (D-21), not the JSON envelope, so the
 * response is read as a Blob and the server filename / truncation header are
 * parsed here for the panel.
 */
export async function exportAuditLogs(params = {}) {
  const response = await axiosClient.get('/admin/audit-logs/export', {
    params,
    responseType: 'blob',
  });

  const disposition = String(headerValue(response?.headers, 'content-disposition') ?? '');
  const filenameMatch = /filename="?([^";]+)"?/i.exec(disposition);
  const fallbackExtension = params.format === 'json' ? 'json' : 'csv';

  return {
    blob: response?.data,
    filename: filenameMatch ? filenameMatch[1].trim() : `audit-logs-export.${fallbackExtension}`,
    truncated:
      String(headerValue(response?.headers, 'x-export-truncated') ?? '').toLowerCase() === 'true',
  };
}

/** GET /admin/stats → AdminStats (aggregate counts only; no ticket content) */
export async function stats() {
  const response = await axiosClient.get('/admin/stats');
  return unwrapData(response);
}

/**
 * GET /committees → Committee[].
 *
 * The implementation now lives on the shared catalog surface
 * (`api/catalog.api.js`); it is re-exported here so FE-09's consumers keep
 * their existing import path (see planning/state.md §8).
 */
export { listCommittees };

const adminApi = {
  listUsers,
  createUser,
  updateUser,
  resetUserPassword,
  createCategory,
  updateCategory,
  listCommittees,
  auditLogs,
  exportAuditLogs,
  stats,
};

export default adminApi;
