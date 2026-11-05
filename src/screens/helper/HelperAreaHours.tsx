import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';

const RADII = [5, 10, 15, 20];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function HelperAreaHours() {
  const navigate = useNavigate();
  const { primaryArea, radiusKm, availableDays, setArea, toggleDay } = useHelperJob();

  return (
    <FlowScreenShell>
      <FlowHeader title="Area and hours" step={2} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">Where do you work?</h2>
        <label className="mt-3 flex items-center gap-2.5 bg-white border border-line rounded-2xl px-4 h-14 focus-within:border-brand focus-within:border-2">
          <MapPin className="w-4 h-4 text-ink-faint shrink-0" />
          <input
            type="text"
            value={primaryArea}
            onChange={(e) => setArea({ primaryArea: e.target.value })}
            className="flex-1 bg-transparent outline-none text-ink"
          />
        </label>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">How far will you travel?</h2>
        <div className="relative w-[180px] h-[180px] mx-auto mt-4 shrink-0">
          {RADII.map((r, i) => (
            <span
              key={r}
              className={`absolute inset-0 m-auto rounded-full border ${r <= radiusKm ? 'border-brand/40' : 'border-line'}`}
              style={{ width: `${((i + 1) / RADII.length) * 100}%`, height: `${((i + 1) / RADII.length) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-brand flex flex-col items-center justify-center text-white shrink-0">
            <MapPin className="w-4 h-4" />
            <span className="text-[11px] font-bold leading-none mt-0.5">{radiusKm}km</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 justify-center">
          {RADII.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setArea({ radiusKm: r })}
              className={`h-11 px-4 rounded-full text-sm font-bold border transition ${
                radiusKm === r ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Which days are you available?</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {DAYS.map((d) => {
            const active = availableDays.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                className={`h-11 px-4 rounded-full text-sm font-bold border transition ${
                  active ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink'
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/verify-identity')} className="btn btn-primary w-full">
            Continue
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
