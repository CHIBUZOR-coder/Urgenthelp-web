import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useHelperPendingJobOptional } from '@/context/HelperPendingJobContext';

// Replaces the old full-width IncomingJobBanner (fixed across the top of
// every /helper/* screen, overlapping the role tag, never going away on its
// own). A small bell + badge in the header is the standard pattern for a
// new-job alert (Uber/Bolt driver apps included) — the helper glances at it
// instead of having layout pushed around by it. Renders nothing on customer
// screens, where HelperPendingJobProvider was never mounted.
const PANEL_WIDTH = 288; // px, matches w-72 below
const VIEWPORT_MARGIN = 8;

export function JobAlertBell({ className = '' }: { className?: string }) {
  const ctx = useHelperPendingJobOptional();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open || !buttonRef.current) return;
    const place = () => {
      const rect = buttonRef.current!.getBoundingClientRect();
      const top = rect.bottom + 8;
      // Right-align under the bell when there's room to the left (the
      // normal case). In a narrow host, like the 230px desktop sidebar,
      // that would push the panel off-screen — flip it to open rightward
      // from the bell instead, so it lands over the main content area
      // rather than spilling past the viewport edge.
      const rightAligned = rect.right - PANEL_WIDTH;
      const left = rightAligned >= VIEWPORT_MARGIN
        ? rightAligned
        : Math.min(rect.left, window.innerWidth - PANEL_WIDTH - VIEWPORT_MARGIN);
      setPanelPos({ top, left: Math.max(VIEWPORT_MARGIN, left) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  if (!ctx) return null;
  const { pendingJob, pendingCount, seen, markSeen } = ctx;
  const showBadge = Boolean(pendingJob) && !seen && pendingCount > 0;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={buttonRef}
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

      {open && panelPos && createPortal(
        <>
          <button
            aria-label="Close"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            className="fixed z-50 w-72 bg-white border border-line rounded-card-lg shadow-lg2 p-3"
            style={{ top: panelPos.top, left: panelPos.left }}
          >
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
        </>,
        document.body
      )}
    </div>
  );
}
