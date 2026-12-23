import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { PhotoAddTile } from '@/components/PhotoAddTile';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { getBooking, type BookingResponse } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

export function HelperJobDone() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { paymentMethod, displayName } = useHelperJob();
  const { accessToken } = useAuth();
  const helperFirst = (displayName || 'Adaeze Okafor').split(' ')[0];
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  // Photos have nowhere real to go yet — /complete takes no attachments —
  // kept as a local-only nice-to-have until the backend supports it.
  const [photos, setPhotos] = useState<string[]>([]);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    getBooking(bookingId, accessToken)
      .then(setBooking)
      .catch(() => {});
  }, [accessToken, bookingId]);

  function finish() {
    navigate(paymentMethod === 'cash' ? '/helper/cash-received' : '/helper/home');
  }

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center">
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
            Great work, {helperFirst}
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">Job marked as done — the customer's been notified.</p>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-6">
          <PhotoAddTile
            photos={photos}
            onAdd={(url) => setPhotos((p) => [...p, url])}
            onRemove={(i) => setPhotos((p) => p.filter((_, idx) => idx !== i))}
            size="w-full aspect-square"
          />
        </div>

        {booking && (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6 flex items-center justify-between">
            <div>
              {booking.agreed_price != null && (
                <div className="font-semibold text-ink text-base">{formatNgn(booking.agreed_price)}</div>
              )}
              <div className="text-ink-soft text-sm mt-0.5">
                {paymentMethod === 'cash' ? 'Customer pays you directly' : 'Paid out once they confirm'}
              </div>
            </div>
            <Lock className="w-5 h-5 text-ink-soft shrink-0" />
          </div>
        )}

        <div className="mt-auto pb-8 pt-8">
          <button onClick={finish} className="btn btn-primary w-full">
            Done
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
