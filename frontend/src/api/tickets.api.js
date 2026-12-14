import axiosClient, { unwrapData, unwrapList } from './axiosClient';

/**
 * Ticket resource wrappers. FE-03 (committee queue) owns the two reads below;
 * FE-02 extends this module with the complainant endpoints. Uses the shared
 * axios client only; pages never import axios (Addendum D-11). Response shapes
 * follow Addendum D.1 (`TicketListItem`, `Summary`).
 */

/** GET /tickets → { items: TicketListItem[], meta: { page, limit, total, totalPages } } */
export async function listTickets(params = {}) {
  const response = await axiosClient.get('/tickets', { params });
  return unwrapList(response);
}

/** GET /tickets/summary → Summary ({ total, byStatus, unassigned }) */
export async function getTicketSummary(params = {}) {
  const response = await axiosClient.get('/tickets/summary', { params });
  return unwrapData(response);
}

const ticketsApi = { listTickets, getTicketSummary };

export default ticketsApi;
