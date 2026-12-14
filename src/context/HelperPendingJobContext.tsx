import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getHelperBookings, ApiError, type BookingResponse } from '@/lib/api';
import { notify } from '@/lib/notify';

interface HelperPendingJobContextValue {
  pendingJob: BookingResponse | null;
  // How many offers are actually sitting in 'matched' status for this
  // helper right now (the API's own total, not just the one preview job) —
  // what the bell's badge number reflects.
  pendingCount: number;
  error: string | null;
  // True once the badge for the *current* pendingJob has been dismissed
  // (bell opened, or the helper landed on that job's own request screen).
  // Keyed by job id, not a plain boolean, so a genuinely new offer — even
  // one replacing a just-seen one — lights the badge again on its own.
  seen: boolean;
  markSeen: () => void;
}

const HelperPendingJobContext = createContext<HelperPendingJobContextValue | null>(null);

// Polls once, centrally, for the whole /helper/* tree (mounted in
// HelperLayout) — not per-screen — so a new offer shows up within a few
// seconds no matter which screen the helper is currently on, without
// needing a reload and without each screen firing its own duplicate poll.
export function HelperPendingJobProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [pendingJob, setPendingJob] = useState<BookingResponse | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [seenJobId, setSeenJobId] = useState<string | null>(null);
  const inFlight = useRef(false);
  const lastNotifiedId = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setPendingJob(null);
      setPendingCount(0);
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
        setPendingCount(res.total);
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

  const seen = pendingJob == null || seenJobId === pendingJob.id;
  const markSeen = () => setSeenJobId(pendingJob?.id ?? null);

  return (
    <HelperPendingJobContext.Provider value={{ pendingJob, pendingCount, error, seen, markSeen }}>
      {children}
    </HelperPendingJobContext.Provider>
  );
}

export function useHelperPendingJob() {
  const ctx = useContext(HelperPendingJobContext);
  if (!ctx) throw new Error('useHelperPendingJob must be used within HelperPendingJobProvider');
  return ctx;
}

// For the shared JobAlertBell rendered from AppShell, which is mounted on
// both customer and helper screens — HelperPendingJobProvider only wraps
// /helper/*, so this lets the bell quietly render nothing on customer
// screens instead of throwing, the same pattern as useHelperJobOptional.
export function useHelperPendingJobOptional() {
  return useContext(HelperPendingJobContext);
}
