import { BookingMapLeaflet } from './BookingMapLeaflet';
import { BookingMap3D } from './BookingMap3D';
export type { MapPoint } from './BookingMapLeaflet';

interface BookingMapProps {
  destination: import('./BookingMapLeaflet').MapPoint;
  you?: { latitude: number; longitude: number } | null;
  accessToken?: string | null;
  heightClassName?: string;
}

// Picks the real 3D map (tilt, rotation, extruded buildings — see
// BookingMap3D.tsx) when a MapTiler key is configured, otherwise falls back
// to the free flat Leaflet/OpenStreetMap version (BookingMapLeaflet.tsx) —
// same props either way, so callers never need to know which one rendered.
export function BookingMap(props: BookingMapProps) {
  return import.meta.env.VITE_MAPTILER_API_KEY ? <BookingMap3D {...props} /> : <BookingMapLeaflet {...props} />;
}
