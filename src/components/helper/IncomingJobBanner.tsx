import { useLocation, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useHelperPendingJob } from '@/context/HelperPendingJobContext';

// Floats above whichever /helper/* screen is on screen so a new offer is
// visible immediately — not just when the helper happens to be on Home.
// Hidden on the job-request screen for that exact booking, since that
// screen already shows the full offer with Accept/Decline.
export function IncomingJobBanner() {
  const { pendingJob } = useHelperPendingJob();
  const navigate = useNavigate();
  const location = useLocation();

  if (!pendingJob) return null;
  if (location.pathname === `/helper/job-request/${pendingJob.id}`) return null;

  return (
    <button
      onClick={() => navigate(`/helper/job-request/${pendingJob.id}`)}
      className="fixed left-4 right-4 top-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-card-lg border-2 border-brand bg-white p-3.5 text-left shadow-card"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EDF2FC]">
        <Sparkles className="h-5 w-5 text-brand" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">
          New job nearby · {pendingJob.category_name ?? 'Service request'}
        </span>
        <span className="block truncate text-xs text-ink-soft">{pendingJob.address}</span>
      </span>
      <span className="shrink-0 text-xs font-bold text-brand">View</span>
    </button>
  );
}
