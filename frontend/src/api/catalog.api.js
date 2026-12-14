import axiosClient, { unwrapList } from './axiosClient';

/**
 * Catalog resource wrappers (FE-03). Uses the shared axios client only; pages
 * never import axios (Addendum D-11). Response shapes follow Addendum D.1
 * (`Committee`, `Category`).
 */

/** GET /committees → Committee[] (active committees; the seeded catalog fits one page). */
export async function listCommittees(params = {}) {
  const response = await axiosClient.get('/committees', {
    params: { limit: 50, ...params },
  });
  return unwrapList(response).items;
}

const catalogApi = { listCommittees };

export default catalogApi;
