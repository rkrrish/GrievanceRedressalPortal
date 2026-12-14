import { useCallback, useEffect, useRef, useState } from 'react';
import ticketsApi from '../api/tickets.api';
import { getApiError } from '../api/axiosClient';

const HISTORY_PAGE_SIZE = 50;

const INITIAL_STATE = {
  ticket: null,
  history: [],
  historyMeta: null,
  loading: true,
  error: null,
  historyError: null,
};

/**
 * Normalise an axios failure into `{ status, code, message }` so the page can
 * distinguish 403 (scope) from 404 (missing) without importing axios.
 */
function toPageError(error) {
  const apiError = getApiError(error);
  return {
    status: error?.response?.status ?? 0,
    code: apiError.code,
    message: apiError.message,
  };
}

/**
 * Ticket detail + activity history for the grievance workspace (FE-04).
 *
 * `reload()` refetches both resources; the previous ticket stays visible while
 * the request is in flight and is replaced (never merged) when it resolves, so
 * a stale response can never overwrite fresher state. History is paginated
 * ascending and `loadMoreHistory()` appends the next page.
 *
 * @param {string} ticketId
 * @returns {{ticket: object|null, history: array, historyMeta: object|null,
 *   loading: boolean, error: object|null, historyError: object|null,
 *   reload: Function, loadMoreHistory: Function, loadingMoreHistory: boolean}}
 */
export default function useTicket(ticketId) {
  const [state, setState] = useState({ ...INITIAL_STATE, ticketId });
  const [reloadToken, setReloadToken] = useState(0);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const historyRequestRef = useRef(0);

  // Route param change: reset synchronously during render so the previous
  // ticket is never shown for the new id (React's documented derive-state pattern).
  if (state.ticketId !== ticketId) {
    setState({ ...INITIAL_STATE, ticketId });
  }

  useEffect(() => {
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: null, historyError: null }));

    async function load() {
      let detail;
      try {
        detail = await ticketsApi.get(ticketId);
      } catch (error) {
        if (!cancelled) {
          setState({ ...INITIAL_STATE, ticketId, loading: false, error: toPageError(error) });
        }
        return;
      }

      if (cancelled) return;
      setState((current) => ({ ...current, ticket: detail, loading: false }));

      try {
        const result = await ticketsApi.history(ticketId, { page: 1, limit: HISTORY_PAGE_SIZE });
        if (cancelled) return;
        setState((current) => ({
          ...current,
          history: result.items ?? [],
          historyMeta: result.meta ?? null,
        }));
      } catch (error) {
        if (cancelled) return;
        setState((current) => ({
          ...current,
          history: [],
          historyMeta: null,
          historyError: toPageError(error),
        }));
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [ticketId, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const loadMoreHistory = useCallback(async () => {
    const meta = state.historyMeta;
    if (!meta || (meta.page ?? 1) >= (meta.totalPages ?? 1)) return;

    const requestId = historyRequestRef.current + 1;
    historyRequestRef.current = requestId;
    setLoadingMoreHistory(true);

    try {
      const result = await ticketsApi.history(ticketId, {
        page: (meta.page ?? 1) + 1,
        limit: HISTORY_PAGE_SIZE,
      });
      if (historyRequestRef.current !== requestId) return;
      setState((current) => ({
        ...current,
        history: [...current.history, ...(result.items ?? [])],
        historyMeta: result.meta ?? current.historyMeta,
      }));
    } catch (error) {
      if (historyRequestRef.current !== requestId) return;
      setState((current) => ({ ...current, historyError: toPageError(error) }));
    } finally {
      if (historyRequestRef.current === requestId) setLoadingMoreHistory(false);
    }
  }, [ticketId, state.historyMeta]);

  return { ...state, reload, loadMoreHistory, loadingMoreHistory };
}
