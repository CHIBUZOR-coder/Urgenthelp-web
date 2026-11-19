import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { PhotoAddTile } from '@/components/PhotoAddTile';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperJobDone() {
  const navigate = useNavigate();
  const { paymentMethod, displayName } = useHelperJob();
  const helperFirst = (displayName || 'Adaeze Okafor').split(' ')[0];
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function submit() {
    setSubmitting(true);
    setTimeout(() => navigate(paymentMethod === 'cash' ? '/helper/cash-received' : '/helper/home'), 800);
  }

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center">
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
            Great work, {helperFirst}
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            Photos help {CURRENT_JOB.customerName.split(' ')[0]} see the result before confirming the job is done.
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-6">
          <PhotoAddTile photos={photos} onAdd={(url) => setPhotos((p) => [...p, url])} size="w-full aspect-square" />
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-6 flex items-center justify-between">
          <div>
            <div className="font-semibold text-ink text-base">₦{CURRENT_JOB.priceOffered.toLocaleString()}</div>
            <div className="text-ink-soft text-sm mt-0.5">
              {paymentMethod === 'cash' ? `${CURRENT_JOB.customerName.split(' ')[0]} pays you directly` : 'Paid out once they confirm'}
            </div>
          </div>
          <Lock className="w-5 h-5 text-ink-soft shrink-0" />
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={submit} disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Submitting…
              </>
            ) : (
              'Submit and notify customer'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
