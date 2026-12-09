import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getHelperBookings, ApiError, type BookingResponse } from '@/lib/api';
import { notify } from '@/lib/notify';

interface HelperPendingJobContextValue {
  pendingJob: BookingResponse | null;
  error: string | null;
}

const HelperPendingJobContext = createContext<HelperPendingJobContextValue | null>(null);

// Polls once, centrally, for the whole /helper/* tree (mounted in
// HelperLayout) — not per-screen — so a new offer shows up within a few
// seconds no matter which screen the helper is currently on, without
// needing a reload and without each screen firing its own duplicate poll.
export function HelperPendingJobProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [pendingJob, setPendingJob] = useState<BookingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const lastNotifiedId = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setPendingJob(null);
      return;
    }
    let active = true;

    async function refresh() {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        const res = await getHelperBookings({ status: 'matched', page_size: 1 }, accessToken!);
        if (!active) return;
        const next = res.items[0] ?? null;
        if (next && next.id !== lastNotifiedId.current) {
          lastNotifiedId.current = next.id;
          void notify('New job nearby', {
            body: `${next.category_name ?? 'Service request'} · ${next.address}`,
            tag: `job-offer-${next.id}`,
          });
        }
        setPendingJob((current) =>
          current?.id === next?.id && current?.updated_at === next?.updated_at ? current : next
        );
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not check for new job offers. Please try again.');
      } finally {
        inFlight.current = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accessToken]);

  return (
    <HelperPendingJobContext.Provider value={{ pendingJob, error }}>
      {children}
    </HelperPendingJobContext.Provider>
  );
}

export function useHelperPendingJob() {
  const ctx = useContext(HelperPendingJobContext);
  if (!ctx) throw new Error('useHelperPendingJob must be used within HelperPendingJobProvider');
  return ctx;
}
