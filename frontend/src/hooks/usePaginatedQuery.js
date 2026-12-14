import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY_STATE = { items: [], meta: null, loading: true, error: null };

/**
 * Paginated list state for API wrappers that return `{ items, meta }`.
 *
 * `queryFn` is called with `{ ...params, page }`. When `params` changes the
 * page resets to 1 during the same render (no wasted request for the old page)
 * and an in-flight request for stale inputs is ignored when it settles.
 *
 * @param {(params: object) => Promise<{ items: array, meta: object|null }>} queryFn
 * @param {object} [params] filter params; the hook owns `page`
 * @param {{ enabled?: boolean, initialPage?: number }} [options]
 * @returns {{ items: array, meta: object|null, page: number, setPage: Function, loading: boolean, error: Error|null, reload: Function }}
 */
export default function usePaginatedQuery(queryFn, params = {}, options = {}) {
  const { enabled = true, initialPage = 1 } = options;
  const paramsKey = JSON.stringify(params ?? {});

  // Latest params without making the effect depend on the object identity.
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [page, setPage] = useState(initialPage);
  const [lastParamsKey, setLastParamsKey] = useState(paramsKey);
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState({ ...EMPTY_STATE, loading: enabled });

  // Adjust state during render so a filter change and its page reset produce
  // exactly one request (React's documented "derive state from props" pattern).
  if (lastParamsKey !== paramsKey) {
    setLastParamsKey(paramsKey);
    setPage(initialPage);
  }

  useEffect(() => {
    if (!enabled) {
      setState((current) => ({ ...current, loading: false }));
      return undefined;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: null }));

    Promise.resolve(queryFn({ ...paramsRef.current, page }))
      .then((result) => {
        if (cancelled) return;
        setState({
          items: result?.items ?? [],
          meta: result?.meta ?? null,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({ items: [], meta: null, loading: false, error });
      });

    return () => {
      cancelled = true;
    };
  }, [queryFn, paramsKey, page, reloadToken, enabled]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  return {
    items: state.items,
    meta: state.meta,
    page,
    setPage,
    loading: state.loading,
    error: state.error,
    reload,
  };
}
