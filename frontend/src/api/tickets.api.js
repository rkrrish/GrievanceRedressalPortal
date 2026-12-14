import axiosClient, { unwrapData, unwrapList } from './axiosClient';

/**
 * Grievance/ticket resource wrappers (FE-02/FE-03). Uses the shared axios
 * client only; pages never import axios (Addendum D-11). Response shapes
 * follow Addendum D.1 (`TicketListItem`, `TicketDetail`, `Summary`) and the
 * BE-06+ endpoints. Later frontend tickets reuse these calls.
 */

/** GET /tickets → { items: TicketListItem[], meta: { page, limit, total, totalPages } } */
export async function list(params = {}) {
  const response = await axiosClient.get('/tickets', { params });
  return unwrapList(response);
}

/** GET /tickets/summary → Summary (caller-scoped counts) */
export async function summary(params = {}) {
  const response = await axiosClient.get('/tickets/summary', { params });
  return unwrapData(response);
}

/** POST /tickets → TicketDetail (complainants only) */
export async function create(payload) {
  const response = await axiosClient.post('/tickets', payload);
  return unwrapData(response);
}

/** GET /tickets/:ticketId → TicketDetail */
export async function get(ticketId) {
  const response = await axiosClient.get(`/tickets/${ticketId}`);
  return unwrapData(response);
}

/** GET /tickets/:ticketId/history → { items: HistoryEntry[], meta } (ascending) */
export async function history(ticketId, params = {}) {
  const response = await axiosClient.get(`/tickets/${ticketId}/history`, { params });
  return unwrapList(response);
}

/** GET /tickets/:ticketId/messages → { items: Message[], meta } (ascending) */
export async function messages(ticketId, params = {}) {
  const response = await axiosClient.get(`/tickets/${ticketId}/messages`, { params });
  return unwrapList(response);
}

/** POST /tickets/:ticketId/messages → { message: Message, ticketStatus } */
export async function postMessage(ticketId, payload) {
  const response = await axiosClient.post(`/tickets/${ticketId}/messages`, payload);
  return unwrapData(response);
}

/** POST /tickets/:ticketId/transitions → TicketDetail */
export async function transition(ticketId, payload) {
  const response = await axiosClient.post(`/tickets/${ticketId}/transitions`, payload);
  return unwrapData(response);
}

/** POST /tickets/:ticketId/feedback → { feedback } */
export async function feedback(ticketId, payload) {
  const response = await axiosClient.post(`/tickets/${ticketId}/feedback`, payload);
  return unwrapData(response);
}

/** POST /tickets/:ticketId/assignments → TicketDetail */
export async function assign(ticketId, payload) {
  const response = await axiosClient.post(`/tickets/${ticketId}/assignments`, payload);
  return unwrapData(response);
}

/** PATCH /tickets/:ticketId/priority → TicketDetail */
export async function setPriority(ticketId, payload) {
  const response = await axiosClient.patch(`/tickets/${ticketId}/priority`, payload);
  return unwrapData(response);
}

const ticketsApi = {
  list,
  summary,
  create,
  get,
  history,
  messages,
  postMessage,
  transition,
  feedback,
  assign,
  setPriority,
};

export default ticketsApi;
