import axiosClient, { unwrapData, unwrapList } from './axiosClient';

/**
 * Catalog resource wrappers (FE-02/FE-03). The only axios surface lives in
 * `axiosClient.js` (Addendum D-11); shapes follow Addendum D.1 (`Category`,
 * `Committee`).
 */

/** GET /categories → Category[] (active-only for non-admins; paginated server-side) */
export async function categories(params = {}) {
  const response = await axiosClient.get('/categories', { params });
  return unwrapList(response).items;
}

/** GET /committees → Committee[] (active committees; the seeded catalog fits one page). */
export async function listCommittees(params = {}) {
  const response = await axiosClient.get('/committees', {
    params: { limit: 50, ...params },
  });
  return unwrapList(response).items;
}

/** GET /committees/:committeeId/members → CommitteeMember[] (active members, no email). */
export async function committeeMembers(committeeId) {
  const response = await axiosClient.get(`/committees/${committeeId}/members`);
  return unwrapData(response);
}

const catalogApi = { categories, listCommittees, committeeMembers };

export default catalogApi;
