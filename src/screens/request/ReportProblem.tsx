import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { PhotoAddTile } from '@/components/PhotoAddTile';
import { Spinner } from '@/components/Spinner';

const REASONS = [
  "Helper didn't show up",
  'Poor quality of work',
  'Damaged property',
  'Unsafe or unprofessional behaviour',
  'Billing or payment issue',
  'Other',
];

export function ReportProblem() {
  const navigate = useNavigate();
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  function submit() {
    setSubmitting(true);
    setTimeout(() => navigate('/home'), 700);
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Report a problem" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
          What went wrong?
        </h1>
        <p className="text-ink-soft text-base mt-2">
          We'll review this and get back to you within a few hours.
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

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Tell us more</h2>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="What happened?"
          rows={4}
          className="mt-3 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
        />

        <div className="flex items-center justify-between mt-6">
          <h2 className="font-display font-semibold text-lg text-ink">Photos</h2>
          <span className="text-xs text-ink-soft">Optional</span>
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          <PhotoAddTile
            photos={photos}
            onAdd={(url) => setPhotos((p) => [...p, url])}
            onRemove={(i) => setPhotos((p) => p.filter((_, idx) => idx !== i))}
          />
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={submit} disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Submitting…
              </>
            ) : (
              'Submit report'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
