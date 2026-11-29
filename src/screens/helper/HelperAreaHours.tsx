import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Navigation } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { getHelperMe, updateHelperMe, ApiError, type AvailabilitySchedule } from '@/lib/api';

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
  const { accessToken, profile, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // Without real coordinates, the matching engine has nothing to compute
  // distance against — a helper with null lat/lng can't match any customer,
  // regardless of how similar the address text looks. This was previously
  // missing entirely (address text was sent, coordinates never were). Seeded
  // from the saved profile so re-saving without re-tapping "use my location"
  // doesn't null out a location that was previously captured.
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(() =>
    profile?.latitude != null && profile?.longitude != null
      ? { latitude: profile.latitude, longitude: profile.longitude }
      : null
  );
  // A profile with an address already on it means this is an edit of an
  // existing helper account (reached via Profile > Area and hours), not
  // first-time onboarding — decides where "Continue" sends the user after
  // saving, and whether HelperJobContext (which only exists in memory, so
  // it's empty after a fresh login) needs backfilling from the real backend
  // state below.
  const [isEditingExisting] = useState(() => Boolean(profile?.address));

  // HelperJobContext is onboarding-wizard state, kept only in memory — a
  // returning helper who reloaded or logged in fresh has none of it, so this
  // screen would otherwise render the defaults (blank area, 10km, Mon-Fri)
  // instead of what's actually saved. Only backfills fields the context
  // doesn't already have a real value for, so it doesn't clobber edits made
  // earlier in the same onboarding session.
  useEffect(() => {
    if (!accessToken || !isEditingExisting) return;
    if (profile?.address && !primaryArea) setArea({ primaryArea: profile.address });
    getHelperMe(accessToken)
      .then((helper) => {
        setArea({ radiusKm: helper.service_radius_km });
        if (helper.availability_schedule) {
          // Reconcile against the default Mon-Fri the context starts with:
          // flip on anything the backend has that isn't already on, and flip
          // off anything that's on but the backend doesn't have.
          for (const { label, key } of DAYS) {
            const shouldBeOn = Boolean(helper.availability_schedule[key]);
            if (shouldBeOn !== availableDays.includes(label)) toggleDay(label);
          }
        }
      })
      .catch(() => {
        // Keep whatever the context already had — not worth blocking the screen over.
      });
    // Intentionally only runs once on mount to seed from the backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location services are not available in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setCoords(nextCoords);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError('Could not detect your location. Please allow location access and try again.');
      },
      { timeout: 4000 }
    );
  }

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
        updateProfile({
          address: primaryArea.trim() || null,
          address_type: 'work',
          // coords is seeded from the saved profile, so this only goes back
          // to null if the account never had a location captured at all.
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
        updateHelperMe({ service_radius_km: radiusKm, availability_schedule }, accessToken),
      ]);
      if (isEditingExisting) navigate(-1);
      else navigate('/helper/verify-identity');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your area and hours. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <FlowScreenShell>
      <FlowHeader
        title="Area and hours"
        step={isEditingExisting ? undefined : 2}
        totalSteps={isEditingExisting ? undefined : 5}
        hideForward={isEditingExisting}
      />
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
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex items-center gap-1.5 text-brand font-semibold text-sm mt-2 self-start"
        >
          {locating ? <Spinner className="w-3.5 h-3.5" /> : <Navigation className="w-3.5 h-3.5" />}
          {locating ? 'Locating…' : coords ? 'Location captured' : 'Use my current location'}
        </button>
        {coords && (
          <p className="text-ink-faint text-xs mt-1">
            {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
          </p>
        )}
        <p className="text-ink-faint text-xs mt-1">
          Customers near your actual location find you first — this matters more than the address text.
        </p>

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
            disabled={saving || (!primaryArea.trim() && !coords)}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {saving ? (
              <>
                <Spinner className="w-4 h-4" /> Saving…
              </>
            ) : isEditingExisting ? (
              'Save'
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
