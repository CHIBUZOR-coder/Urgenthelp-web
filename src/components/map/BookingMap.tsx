import { useEffect, useState } from 'react';
import { getRoute, type RouteResponse } from '@/lib/api';
import { JourneyMap, type HelperLocation } from './JourneyMap';

export interface MapPoint {
  latitude: number;
  longitude: number;
  label: string;
}

interface BookingMapProps {
  destination: MapPoint;
  you?: { latitude: number; longitude: number } | null;
  accessToken?: string | null;
  heightClassName?: string;
}

// Thin adapter over JourneyMap (free OpenFreeMap tiles, no API key needed) —
// fetches the real route itself from `you`/`destination` the same way the
// old BookingMap3D/BookingMapLeaflet split used to, so callers keep the
// exact same props regardless of which map engine renders underneath.
export function BookingMap({ destination, you, accessToken, heightClassName }: BookingMapProps) {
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
        // Falls back to no route line/ETA — the two pins and the fitted
        // camera still show the relationship between them.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, you?.latitude, you?.longitude, destination.latitude, destination.longitude]);

  const helperLocation: HelperLocation | null = you
    ? { latitude: you.latitude, longitude: you.longitude }
    : null;

  return (
    <JourneyMap
      destination={destination}
      helperLocation={helperLocation}
      route={route}
      heightClassName={heightClassName}
      className="bg-slate-100"
    />
  );
}
