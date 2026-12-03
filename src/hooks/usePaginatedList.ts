import { useEffect, useRef, useState } from 'react';

interface UsePaginatedListOptions<T> {
  /** Changing this resets to page 1 and refetches (e.g. switching tabs/filters). */
  resetKey: unknown;
  pageSize: number;
  /** Skip fetching entirely until this is true (e.g. waiting on an access token). */
  enabled: boolean;
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[]; total: number }>;
}

export interface UsePaginatedListResult<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  /** True only until the first fetch for the current resetKey settles — gates a full-page skeleton. */
  initialLoading: boolean;
  /** True while fetching a page after the first (next/previous/retry) — gates disabling pager buttons. */
  pageLoading: boolean;
  error: string | null;
  nextPage: () => void;
  previousPage: () => void;
  /** Re-fetches the current page (the one that just failed). */
  retry: () => void;
}

// A classic page-replace pager (each page swaps `items`, not accumulates
// them) — matches the "Page X of Y" + Previous/Next UI this backs.
export function usePaginatedList<T>({ resetKey, pageSize, enabled, fetchPage }: UsePaginatedListOptions<T>): UsePaginatedListResult<T> {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const hasLoadedOnce = useRef(false);
  const fetchPageRef = useRef(fetchPage);
  fetchPageRef.current = fetchPage;

  useEffect(() => {
    setPage(1);
    hasLoadedOnce.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  useEffect(() => {
    if (!enabled) {
      setInitialLoading(false);
      return;
    }
    let cancelled = false;
    const isFirst = !hasLoadedOnce.current;
    if (isFirst) setInitialLoading(true);
    else setPageLoading(true);
    setError(null);

    fetchPageRef
      .current(page, pageSize)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
        hasLoadedOnce.current = true;
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load this list.');
      })
      .finally(() => {
        if (!cancelled) {
          setInitialLoading(false);
          setPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, page, enabled, pageSize, retryTick]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items,
    total,
    page,
    totalPages,
    initialLoading,
    pageLoading,
    error,
    nextPage: () => setPage((p) => Math.min(p + 1, totalPages)),
    previousPage: () => setPage((p) => Math.max(1, p - 1)),
    retry: () => setRetryTick((t) => t + 1),
  };
}
