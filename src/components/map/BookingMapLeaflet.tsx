import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import { Navigation } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getRoute, type RouteResponse } from '@/lib/api';

export interface MapPoint {
  latitude: number;
  longitude: number;
  label: string;
}

// A thin map-pin teardrop (not a big filled circle) — color alone
// distinguishes destination vs "you", anchored at its bottom tip so it
// points exactly at the coordinate rather than sitting centered over it.
function pinIcon(color: string) {
  return L.divIcon({
    className: '',
    html: `<svg width="24" height="34" viewBox="0 0 24 34" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35))">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 22 12 22s12-13 12-22C24 5.37 18.63 0 12 0z" fill="${color}"/>
      <circle cx="12" cy="12" r="4.5" fill="white"/>
    </svg>`,
    iconSize: [24, 34],
    iconAnchor: [12, 34],
  });
}

const DESTINATION_ICON = pinIcon('#1E4BB8');
const YOU_ARE_HERE_ICON = pinIcon('#16A34A');

// Forces Leaflet to re-measure its container once the first paint has
// actually settled — cheap and always-safe, independent of FitBounds below.
function InvalidateOnMount() {
  const map = useMap();
  useEffect(() => {
    const id = requestAnimationFrame(() => map.invalidateSize());
    return () => cancelAnimationFrame(id);
  }, [map]);
  return null;
}

// Keeps every relevant point in view — the two pins, or (once a route is
// loaded) its full geometry, since a real road route can bow out well
// beyond a straight line between its endpoints. Without this, react-leaflet's
// center+zoom only ever frames the destination, so a "you" pin or a route
// leg that's more than a short distance away can end up pushed off-screen
// or, when the two points are close, rendered exactly on top of each other
// with the later marker fully hiding the first.
function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length < 2) return;
    // Leaflet computes this map's pixel size at the moment it's called —
    // if the container (inside a flex/rounded-overlap layout like
    // FlowScreenShell) hasn't fully settled yet on the very first paint,
    // fitBounds can compute a skewed view that crops one of the two points
    // out of frame entirely. invalidateSize() forces it to re-measure the
    // real container first; the rAF defers past that initial paint.
    const id = requestAnimationFrame(() => {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 16 });
    });
    return () => cancelAnimationFrame(id);
  }, [map, key]);
  return null;
}

function formatEta(seconds: number) {
  const mins = Math.round(seconds / 60);
  if (mins < 1) return 'under a minute away';
  if (mins < 60) return `${mins} min away`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m away`;
}

interface BookingMapProps {
  // The job's address — the one real, always-available coordinate on a
  // booking. There is no live helper-location endpoint on the backend today
  // (confirmed against the live OpenAPI spec), so this map intentionally
  // shows a static destination pin rather than a fabricated moving helper
  // marker — see LIVE_LOCATION_BACKEND_SPEC.md for what real live tracking
  // would need (the WebSocket channel for it exists but is still blocked at
  // the infra level, confirmed live as of 2026-12-13).
  destination: MapPoint;
  // Optional second pin — a one-time GPS read, not a continuously tracked
  // position. It does not move or update again after the screen loads, even
  // if the device physically moves.
  you?: { latitude: number; longitude: number } | null;
  // When provided (with `you` also set), fetches a real road route via
  // GET /geo/route and draws it instead of a straight line, plus shows the
  // real distance/ETA. Live as of 2026-12-13, currently always returns a
  // straight-line Haversine fallback (OSRM isn't deployed yet) — renders
  // identically either way, and will start tracing real roads automatically
  // once OSRM comes online, no frontend change needed.
  accessToken?: string | null;
  heightClassName?: string;
}

export function BookingMapLeaflet({ destination, you, accessToken, heightClassName = 'h-[280px] md:h-[320px]' }: BookingMapProps) {
  const center: [number, number] = [destination.latitude, destination.longitude];
  const youPoint: [number, number] | null = you ? [you.latitude, you.longitude] : null;
  const [route, setRoute] = useState<RouteResponse | null>(null);

  useEffect(() => {
    setRoute(null);
    if (!you || !accessToken) return;
    let cancelled = false;
    getRoute(you, destination, accessToken)
      .then((r) => {
        if (!cancelled) setRoute(r);
      })
      .catch(() => {
        // Falls back to the plain dashed straight line below — never block
        // the map over a routing hiccup.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, you?.latitude, you?.longitude, destination.latitude, destination.longitude]);

  const routeLine: [number, number][] | null = route ? route.geometry.map(([lng, lat]) => [lat, lng]) : null;
  const fitPoints = routeLine && routeLine.length > 1 ? routeLine : youPoint ? [center, youPoint] : [];

  return (
    <div className={`relative w-full overflow-hidden ${heightClassName}`}>
      <MapContainer
        center={center}
        zoom={15}
        scrollWheelZoom={false}
        className="w-full h-full"
        attributionControl={true}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />
        {youPoint && (
          <Polyline
            positions={routeLine ?? [youPoint, center]}
            pathOptions={{ color: '#1E4BB8', weight: routeLine ? 4 : 3, opacity: 0.85, dashArray: routeLine ? undefined : '2 10' }}
          />
        )}
        <Marker position={center} icon={DESTINATION_ICON} />
        {youPoint && <Marker position={youPoint} icon={YOU_ARE_HERE_ICON} />}
        {fitPoints.length >= 2 ? <FitBounds points={fitPoints} /> : <InvalidateOnMount />}
      </MapContainer>
      {route && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-3 z-[1000] bg-white rounded-pill shadow-card px-3.5 h-9 flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Navigation className="w-3.5 h-3.5 text-brand shrink-0" />
          {(route.distance_meters / 1000).toFixed(1)} km · {formatEta(route.duration_seconds)}
        </div>
      )}
    </div>
  );
}
