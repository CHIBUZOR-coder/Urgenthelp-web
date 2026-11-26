import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getBooking, completeBooking, ApiError, type BookingResponse } from '@/lib/api';

export function HelperJobInProgress() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAuth();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    getBooking(bookingId, accessToken)
      .then(setBooking)
      .catch(() => {});
  }, [accessToken, bookingId]);

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const h = String(Math.floor(elapsed / 3600)).padStart(1, '0');
  const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');

  async function markDone() {
    if (completing) return;
    // No real booking to act on (e.g. reached via the local-only counter-offer
    // path) — just move on without calling the API.
    if (!accessToken || !bookingId) {
      navigate('/helper/job-done');
      return;
    }
    setError(null);
    setCompleting(true);
    try {
      await completeBooking(bookingId, accessToken);
      navigate(`/helper/job-done/${bookingId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not mark this job as done. Please try again.');
    } finally {
      setCompleting(false);
    }
  }

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <span className="w-11 h-11" />
        <span className="font-bold text-ink text-base">Job in progress</span>
        <button
          onClick={() => navigate('/helper/messages')}
          aria-label="Message"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <MessageCircle className="w-5 h-5" />
        </button>
      </header>

      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-2">
          <span className="font-display font-semibold text-[48px] leading-none tracking-[-0.02em] text-ink">
            {h}:{m}:{s}
          </span>
          <p className="text-ink-soft text-sm mt-2">{booking?.category_name ?? 'Service in progress'}</p>
        </div>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8">
          <button onClick={markDone} disabled={completing} className="btn btn-primary w-full disabled:opacity-60">
            {completing ? (
              <>
                <Spinner className="w-4 h-4" /> Completing…
              </>
            ) : (
              'Mark job as done'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
