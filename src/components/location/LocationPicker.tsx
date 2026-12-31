import { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Search, Check, Users } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { landmarksNear } from '@/data/landmarks';
import {
  reverseGeocode,
  searchAddress,
  getHelpersNearby,
  type AddressSuggestion,
} from '@/lib/api';

export interface LocationValue {
  // null means "we have real coordinates but no resolved label yet" — never
  // a placeholder string like "Current location" standing in for a real
  // address. Callers that require a non-null address (e.g. booking creation)
  // must guard for this themselves rather than treat a placeholder as real.
  address: string | null;
  latitude: number;
  longitude: number;
  nearestLandmark?: string | null;
}

interface LocationPickerProps {
  value: LocationValue | null;
  onChange: (value: LocationValue) => void;
  /** Needed for the reverse-geocode preview and the nearby-helpers hint; both are skipped without it. */
  accessToken?: string | null;
  /** Scopes the "helpers nearby" hint to a specific service category. */
  categoryId?: string | null;
  /**
   * The "helpers nearby" count comes from a public, unauthenticated endpoint
   * that has no way to know who's asking — so on the helper's own
   * area-setup screen, their own profile can show up in their own nearby
   * search once they're online, inflating the count by one. Pass the
   * current user's own id here (helper screens only) to filter it out.
   */
  excludeHelperId?: string | null;
  /** Helper onboarding needs a landmark distinct from the main address — customer booking doesn't. */
  showLandmarkField?: boolean;
  /**
   * Helper profiles actually require this (the backend rejects clearing it
   * to null) — customer addresses don't have a backend field for it at all,
   * it's purely a display nicety there. Changes the label from "(optional)"
   * and is enforced by the consuming screen before submit, not here.
   */
  landmarkRequired?: boolean;
  /**
   * 'card': starts collapsed to a summary row with a "Change" button (fits the
   * compact "Where?" card pattern). 'inline': always expanded (fits a full-page
   * address form). Defaults to 'card'.
   */
  variant?: 'card' | 'inline';
}

function useDebounced<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function LocationPicker({
  value,
  onChange,
  accessToken,
  categoryId,
  excludeHelperId,
  showLandmarkField = false,
  landmarkRequired = false,
  variant = 'card',
}: LocationPickerProps) {
  const [editing, setEditing] = useState(variant === 'inline' || !value);
  const [locating, setLocating] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [manualAddress, setManualAddress] = useState('');
  // Pre-filled from an already-set value (editing a saved address) so the
  // box shows what's actually selected instead of starting blank.
  const [query, setQuery] = useState(value?.address ?? '');
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [nearbyCount, setNearbyCount] = useState<number | null>(null);
  // Set right before a programmatic setQuery() (GPS/landmark/suggestion pick)
  // so that change doesn't re-trigger the autocomplete search below — only
  // the user's own typing should do that.
  const suppressSearch = useRef(false);
  // A silent, best-effort GPS probe purely to rank the landmark chips by
  // proximity — separate from "Use my current location", which is an
  // explicit user action that actually sets the value. If the browser
  // already has permission this resolves instantly with no extra prompt; if
  // it would prompt or fails, it just silently leaves the list unsorted.
  const [sortOrigin, setSortOrigin] = useState<{ latitude: number; longitude: number } | null>(null);
  const debouncedQuery = useDebounced(query, 350);
  const requestSeq = useRef(0);

  useEffect(() => {
    if (value) {
      setSortOrigin({ latitude: value.latitude, longitude: value.longitude });
      return;
    }
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => setSortOrigin({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => {},
      { timeout: 4000, maximumAge: 300000 }
    );
    // Intentionally only runs once on mount (or when `value` first exists) —
    // this is a one-time ranking hint, not something to keep re-polling for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedLandmarks = landmarksNear(sortOrigin?.latitude ?? null, sortOrigin?.longitude ?? null);

  // Address autocomplete — skipped entirely without a LocationIQ key or a short query.
  useEffect(() => {
    if (suppressSearch.current) {
      suppressSearch.current = false;
      setSuggestions([]);
      return;
    }
    if (!debouncedQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const seq = ++requestSeq.current;
    setSearching(true);
    searchAddress(debouncedQuery)
      .then((results) => {
        if (requestSeq.current === seq) setSuggestions(results);
      })
      .finally(() => {
        if (requestSeq.current === seq) setSearching(false);
      });
  }, [debouncedQuery]);

  // Live "N helpers nearby" hint once coordinates are known — purely
  // informational, never blocks picking a location.
  useEffect(() => {
    if (!value) {
      setNearbyCount(null);
      return;
    }
    let cancelled = false;
    getHelpersNearby(value.latitude, value.longitude, { category_id: categoryId ?? undefined, limit: 50 }, accessToken ?? undefined)
      .then((helpers) => {
        if (cancelled) return;
        const count = excludeHelperId
          ? helpers.filter((h) => h.helper_id !== excludeHelperId).length
          : helpers.length;
        setNearbyCount(count);
      })
      .catch(() => {
        if (!cancelled) setNearbyCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value?.latitude, value?.longitude, categoryId, accessToken, excludeHelperId]);

  // Resolves a human-readable label for GPS coordinates. Never invents one:
  // if reverse geocoding fails or there's no token to call it with, commits
  // `address: null` (real coordinates, no label yet) rather than a fake
  // placeholder string that would otherwise get saved to the backend as if
  // it were a real address — that's exactly what "Current location" showing
  // up as someone's permanent saved address turned out to be.
  function applyCoords(latitude: number, longitude: number) {
    if (accessToken) {
      setResolvingAddress(true);
      reverseGeocode(latitude, longitude, accessToken)
        .then((res) => {
          onChange({ address: res.address, latitude, longitude, nearestLandmark: value?.nearestLandmark ?? null });
          // Reflect the resolved address in the box too, so there's nothing
          // left to retype — only when we actually got one back.
          if (res.address) {
            suppressSearch.current = true;
            setQuery(res.address);
          }
        })
        .catch(() => {
          onChange({ address: null, latitude, longitude, nearestLandmark: value?.nearestLandmark ?? null });
        })
        .finally(() => setResolvingAddress(false));
    } else {
      onChange({ address: null, latitude, longitude, nearestLandmark: value?.nearestLandmark ?? null });
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocateError('Location services are not available in this browser.');
      return;
    }
    setLocateError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        applyCoords(position.coords.latitude, position.coords.longitude);
      },
      () => {
        setLocating(false);
        setLocateError('Could not detect your location. Please allow location access and try again.');
      },
      { timeout: 4000 }
    );
  }

  function saveManualAddress() {
    if (!value) return;
    const trimmed = manualAddress.trim();
    if (trimmed.length < 5) return;
    onChange({
      ...value,
      address: trimmed,
    });
    suppressSearch.current = true;
    setQuery(trimmed);
    setManualAddress('');
    setSuggestions([]);
  }

  function pickLandmark(landmark: { label: string; latitude: number; longitude: number }) {
    onChange({ address: landmark.label, latitude: landmark.latitude, longitude: landmark.longitude, nearestLandmark: value?.nearestLandmark ?? null });
    // Show what was picked instead of clearing the box — nothing left to retype.
    suppressSearch.current = true;
    setQuery(landmark.label);
    setSuggestions([]);
  }

  function pickSuggestion(s: AddressSuggestion) {
    onChange({ address: s.label, latitude: s.latitude, longitude: s.longitude, nearestLandmark: value?.nearestLandmark ?? null });
    suppressSearch.current = true;
    setQuery(s.label);
    setSuggestions([]);
  }

  const editor = (
    <div className="mt-3 space-y-3">
      <button
        type="button"
        onClick={useMyLocation}
        disabled={locating || resolvingAddress}
        className="w-full h-12 rounded-2xl border border-brand/30 bg-[#EDF2FC] flex items-center justify-center gap-2 text-brand font-bold text-sm disabled:opacity-70"
      >
        {(locating || resolvingAddress) && <Spinner className="w-4 h-4" />}
        {locating ? 'Locating…' : resolvingAddress ? 'Resolving your address…' : 'Use my current location'}
      </button>
      {locateError && <p className="text-red-600 text-xs">{locateError}</p>}
      {value && value.address === null && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-amber-900 text-xs font-medium">
              We captured your exact GPS location, but couldn&apos;t confirm a street name. Add a nearby street or landmark so your helper can find you:
            </p>
            <button type="button" onClick={useMyLocation} className="text-amber-900 text-xs font-bold shrink-0 underline">
              Retry
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  saveManualAddress();
                }
              }}
              placeholder="e.g. Behind Tarauni Market, Kano"
              aria-label="Enter street or landmark description"
              className="flex-1 bg-white border border-amber-300 rounded-xl px-3 h-10 outline-none text-ink placeholder:text-ink-faint text-xs focus:border-brand focus:border-2"
            />
            <button
              type="button"
              onClick={saveManualAddress}
              disabled={manualAddress.trim().length < 5}
              className="shrink-0 h-10 px-3.5 rounded-xl bg-brand text-white text-xs font-bold disabled:opacity-50"
            >
              Save
            </button>
          </div>
          {manualAddress.trim().length > 0 && manualAddress.trim().length < 5 && (
            <p className="text-amber-800 text-[11px]">Enter at least 5 characters.</p>
          )}
        </div>
      )}

      <div>
        <span className="text-xs font-semibold text-ink-soft">{sortOrigin ? 'Landmarks near you' : 'Popular landmarks'}</span>
        <div className="flex gap-2 mt-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sortedLandmarks.map((landmark) => (
            <button
              type="button"
              key={landmark.label}
              onClick={() => pickLandmark(landmark)}
              className="shrink-0 h-9 px-3.5 rounded-full border border-line bg-white text-ink text-xs font-semibold whitespace-nowrap"
            >
              {landmark.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <div className="flex items-center gap-2.5 bg-white border border-line rounded-2xl px-4 h-12 focus-within:border-brand focus-within:border-2">
          <Search className="w-4 h-4 text-ink-faint shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for your address"
            className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-faint text-sm"
          />
          {searching && <Spinner className="w-4 h-4 shrink-0" />}
        </div>
        {suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-[calc(100%+4px)] bg-white border border-line rounded-2xl shadow-card z-10 overflow-hidden">
            {suggestions.map((s, i) => (
              <button
                type="button"
                key={`${s.latitude}-${s.longitude}-${i}`}
                onClick={() => pickSuggestion(s)}
                className="w-full text-left px-4 py-3 text-sm text-ink border-b border-line last:border-b-0 hover:bg-panel-2"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        {!import.meta.env.VITE_LOCATIONIQ_API_KEY && (
          <p className="text-ink-faint text-xs mt-1">
            Address search needs a location service key. Use a landmark or your current location for now.
          </p>
        )}
      </div>

      {showLandmarkField && (
        <label className="block">
          <span className="text-xs font-semibold text-ink-soft">
            Nearest landmark{landmarkRequired ? '' : ' (optional)'}
          </span>
          <input
            type="text"
            value={value?.nearestLandmark ?? ''}
            onChange={(e) =>
              value
                ? onChange({ ...value, nearestLandmark: e.target.value })
                : undefined
            }
            disabled={!value}
            placeholder="e.g. Opposite Mega Chicken, black gate"
            className="mt-1.5 w-full bg-white border border-line rounded-2xl px-4 h-11 outline-none text-ink placeholder:text-ink-faint text-sm focus:border-brand focus:border-2 disabled:opacity-50"
          />
        </label>
      )}

      {value && nearbyCount !== null && (
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <Users className="w-3.5 h-3.5 shrink-0" />
          {nearbyCount > 0
            ? `${nearbyCount} helper${nearbyCount === 1 ? '' : 's'} active near this spot`
            : 'No helpers nearby yet, so a response may take longer here'}
        </div>
      )}

      {variant === 'card' && value && (
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="w-full h-11 rounded-2xl bg-brand text-white font-bold text-sm flex items-center justify-center gap-2"
        >
          <Check className="w-4 h-4" /> Use this location
        </button>
      )}
    </div>
  );

  if (variant === 'inline') return editor;

  if (!editing && value) {
    return (
      <div className="bg-panel border border-line rounded-card p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
          <MapPin className="w-5 h-5 text-brand" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-ink text-base truncate">{value.address ?? 'Current location (address unconfirmed)'}</div>
          {nearbyCount !== null && (
            <div className="text-ink-soft text-xs mt-0.5">
              {nearbyCount > 0 ? `${nearbyCount} helper${nearbyCount === 1 ? '' : 's'} nearby` : 'No helpers nearby yet'}
            </div>
          )}
        </div>
        <button type="button" onClick={() => setEditing(true)} className="text-brand font-semibold text-sm shrink-0">
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="bg-panel border border-line rounded-card p-4">
      <div className="font-semibold text-ink text-base">
        {value ? value.address ?? 'Current location (address unconfirmed)' : 'Set your location'}
      </div>
      {editor}
    </div>
  );
}
