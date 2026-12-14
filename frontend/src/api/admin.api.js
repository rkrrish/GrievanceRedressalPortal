import axiosClient, { unwrapData, unwrapList } from './axiosClient';

/**
 * Admin resource wrappers (FE-09). Uses the shared axios client only; pages
 * never import axios (Addendum D-11). User endpoints are BE-04's ADMIN router
 * (`/admin/users`); response shapes follow Addendum D.1 (`AdminUser`).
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

/**
 * GET /committees → Committee[].
 *
 * This is the catalog endpoint, but the committee multi-select and the users
 * table both need it inside the admin workspace. FE-10 owns the category side
 * of the catalog API and may move this helper to `api/catalog.api.js`.
 */
export async function listCommittees() {
  const response = await axiosClient.get('/committees', { params: { limit: 50 } });
  return unwrapList(response).items;
}

const adminApi = { listUsers, createUser, updateUser, resetUserPassword, listCommittees };

export default adminApi;
