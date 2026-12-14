import axiosClient, { unwrapList } from './axiosClient';

/**
 * Catalog resource wrappers (FE-02). The only axios surface lives in
 * `axiosClient.js` (Addendum D-11); shapes follow Addendum D.1 (`Category`).
 */

/** GET /categories → Category[] (active-only for non-admins; paginated server-side) */
export async function categories(params = {}) {
  const response = await axiosClient.get('/categories', { params });
  return unwrapList(response).items;
}

const catalogApi = { categories };

export default catalogApi;
