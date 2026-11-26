import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { updateHelperMe, ApiError, type AvailabilitySchedule } from '@/lib/api';

const RADII = [5, 10, 15, 20];
const DAYS: { label: string; key: keyof AvailabilitySchedule }[] = [
  { label: 'Mon', key: 'mon' },
  { label: 'Tue', key: 'tue' },
  { label: 'Wed', key: 'wed' },
  { label: 'Thu', key: 'thu' },
  { label: 'Fri', key: 'fri' },
  { label: 'Sat', key: 'sat' },
  { label: 'Sun', key: 'sun' },
];
// Day toggles only capture which days a helper works, not hours — default to a
// standard working window until the UI grows per-day time pickers.
const DEFAULT_WINDOW = { start: '08:00', end: '18:00' };

export function HelperAreaHours() {
  const navigate = useNavigate();
  const { primaryArea, radiusKm, availableDays, setArea, toggleDay } = useHelperJob();
  const { accessToken, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function continueToNext() {
    if (!accessToken) return;
    setError(null);
    setSaving(true);
    try {
      const availability_schedule: AvailabilitySchedule = {};
      for (const { label, key } of DAYS) {
        if (availableDays.includes(label)) availability_schedule[key] = DEFAULT_WINDOW;
      }
      await Promise.all([
        updateProfile({ address: primaryArea, address_type: 'work' }),
        updateHelperMe({ service_radius_km: radiusKm, availability_schedule }, accessToken),
      ]);
      navigate('/helper/verify-identity');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your area and hours. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Area and hours" step={2} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">Where do you work?</h2>
        <label className="mt-3 flex items-center gap-2.5 bg-white border border-line rounded-2xl px-4 h-14 focus-within:border-brand focus-within:border-2">
          <MapPin className="w-4 h-4 text-ink-faint shrink-0" />
          <input
            type="text"
            required
            value={primaryArea}
            onChange={(e) => setArea({ primaryArea: e.target.value })}
            placeholder="Lekki Phase 1"
            className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-faint"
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
          {DAYS.map(({ label: d }) => {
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

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8">
          <button
            onClick={continueToNext}
            disabled={saving || !primaryArea.trim()}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {saving ? (
              <>
                <Spinner className="w-4 h-4" /> Saving…
              </>
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
