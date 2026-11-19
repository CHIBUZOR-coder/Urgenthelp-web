import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';

const REASONS = [
  'Change of plans',
  "Found another helper",
  'Price is too high',
  "Helper isn't responding",
  'Booked by mistake',
  'Other',
];

export function CancelBooking() {
  const navigate = useNavigate();
  const { reset } = useBookingRequest();
  const [reason, setReason] = useState(REASONS[0]);
  const [comment, setComment] = useState('');
  const [cancelling, setCancelling] = useState(false);

  function confirmCancel() {
    setCancelling(true);
    setTimeout(() => {
      reset();
      navigate('/bookings');
    }, 700);
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Cancel booking" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
          Why are you cancelling?
        </h1>
        <p className="text-ink-soft text-base mt-2">
          A refund (minus any amount already in progress) is sent back to your original payment method.
        </p>

        <div className="flex flex-col gap-2.5 mt-5">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`flex items-center gap-3 p-4 rounded-card border text-left transition ${
                reason === r ? 'border-2 border-brand bg-panel' : 'border-line bg-panel'
              }`}
            >
              <span className="flex-1 text-ink text-base font-medium">{r}</span>
              <span
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  reason === r ? 'border-brand' : 'border-line'
                }`}
              >
                {reason === r && <span className="w-3 h-3 rounded-full bg-brand" />}
              </span>
            </button>
          ))}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Anything else?</h2>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional — tell us more"
          rows={3}
          className="mt-3 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
        />

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={confirmCancel} disabled={cancelling} className="btn btn-danger w-full disabled:opacity-60">
            {cancelling ? (
              <>
                <Spinner className="w-4 h-4" /> Cancelling…
              </>
            ) : (
              'Cancel booking'
            )}
          </button>
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full">
            Keep booking
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
