import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

export function PersonalInfoView({ rows }: { rows: { label: string; value: string }[] }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink">Personal info</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg px-4">
          {rows.map((r) => (
            <div key={r.label} className="py-3.5">
              <div className="text-ink-faint text-xs font-semibold uppercase tracking-wide">{r.label}</div>
              <div className="text-ink text-base mt-1">{r.value || 'Not set'}</div>
            </div>
          ))}
        </div>
        <p className="text-ink-soft text-sm mt-4">
          Editing personal info isn't available yet — check back soon.
        </p>
      </div>
    </div>
  );
}
