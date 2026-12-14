import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useHelperPendingJobOptional } from '@/context/HelperPendingJobContext';

// Replaces the old full-width IncomingJobBanner (fixed across the top of
// every /helper/* screen, overlapping the role tag, never going away on its
// own). A small bell + badge in the header is the standard pattern for a
// new-job alert (Uber/Bolt driver apps included) — the helper glances at it
// instead of having layout pushed around by it. Renders nothing on customer
// screens, where HelperPendingJobProvider was never mounted.
export function JobAlertBell({ className = '' }: { className?: string }) {
  const ctx = useHelperPendingJobOptional();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!ctx) return null;
  const { pendingJob, pendingCount, seen, markSeen } = ctx;
  const showBadge = Boolean(pendingJob) && !seen && pendingCount > 0;

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          markSeen();
        }}
        aria-label={showBadge ? `${pendingCount} new job alert${pendingCount === 1 ? '' : 's'}` : 'Job alerts'}
        className="relative w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
      >
        <Bell className="w-5 h-5" />
        {showBadge && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger border-2 border-white text-white text-[10px] font-bold leading-none flex items-center justify-center">
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            aria-label="Close"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 bg-white border border-line rounded-card-lg shadow-lg2 p-3">
            {pendingJob ? (
              <button
                onClick={() => {
                  setOpen(false);
                  navigate(`/helper/job-request/${pendingJob.id}`);
                }}
                className="w-full text-left flex items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-ink text-sm truncate">
                    New job nearby · {pendingJob.category_name ?? 'Service request'}
                  </div>
                  <div className="text-ink-soft text-xs truncate mt-0.5">{pendingJob.address}</div>
                </div>
                <span className="shrink-0 text-xs font-bold text-brand">View</span>
              </button>
            ) : (
              <p className="text-ink-soft text-sm text-center py-1">No new job alerts right now.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
