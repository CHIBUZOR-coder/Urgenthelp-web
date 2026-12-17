import { useEffect, useRef, useState } from 'react';
import { MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Navigation } from 'lucide-react';
import { getRoute, type RouteResponse } from '@/lib/api';
import type { MapPoint } from './BookingMapLeaflet';

const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_API_KEY;

// Without this, MapLibre requests its background worker from a hardcoded
// unbundled path (/assets/maplibre-gl-worker.mjs) that Vite never actually
// emits — Vercel's SPA catch-all then serves index.html for that 404 instead
// of a real 404, and the browser rejects it for the wrong MIME type. Pointing
// it at the `?url` import makes Vite bundle the real worker file and gives
// MapLibre its real, hashed, deployed path. Tile parsing happens in that
// worker, so without this the map initializes (controls, attribution) but no
// tile ever renders.
setWorkerUrl(maplibreWorkerUrl);

function pinEl(color: string) {
  const el = document.createElement('div');
  el.style.width = '24px';
  el.style.height = '34px';
  el.style.filter = 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))';
  el.innerHTML = `<svg width="24" height="34" viewBox="0 0 24 34" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 22 12 22s12-13 12-22C24 5.37 18.63 0 12 0z" fill="${color}"/>
    <circle cx="12" cy="12" r="4.5" fill="white"/>
  </svg>`;
  return el;
}

function haversineKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function formatEta(seconds: number) {
  const mins = Math.round(seconds / 60);
  if (mins < 1) return 'under a minute away';
  if (mins < 60) return `${mins} min away`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m away`;
}

interface BookingMap3DProps {
  destination: MapPoint;
  you?: { latitude: number; longitude: number } | null;
  accessToken?: string | null;
  heightClassName?: string;
}

// Real 3D map (tilt, rotation, extruded buildings) via MapLibre GL + MapTiler
// vector tiles — only rendered when VITE_MAPTILER_API_KEY is set; BookingMap
// (the dispatcher) falls back to the flat Leaflet/OSM version otherwise, so
// nothing breaks for anyone running without that key configured yet.
export function BookingMap3D({ destination, you, accessToken, heightClassName = 'h-[280px] md:h-[320px]' }: BookingMap3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const destMarkerRef = useRef<Marker | null>(null);
  const youMarkerRef = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RouteResponse | null>(null);

  // Init once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`,
      center: [destination.longitude, destination.latitude],
      zoom: 16,
      // A steep pitch eats most of the vertical space in this short card
      // showing sky/horizon instead of the ground the pins sit on — fine on
      // a full-screen map, not here. Kept modest so the tilt still reads as
      // "3D" without squeezing the actual markers into a thin strip.
      pitch: 25,
      bearing: -10,
      attributionControl: { compact: true },
    });
    // top-left is where both Tracking.tsx and HelperNavigate.tsx place their
    // own back button, and top-right their call button — bottom-right is the
    // only corner neither screen's chrome already occupies.
    map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.on('load', () => {
      // MapTiler's own styles ship an OpenMapTiles vector source that
      // already includes building footprints with height data — add a 3D
      // extrusion layer on top rather than needing a separate buildings
      // source. Defensive: only add it if that source is actually present,
      // since MapTiler could change the underlying style without notice.
      const style = map.getStyle();
      if (style.sources && 'openmaptiles' in style.sources) {
        map.addLayer({
          id: 'building-3d',
          source: 'openmaptiles',
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 14,
          paint: {
            'fill-extrusion-color': '#D9E2F5',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.75,
          },
        });
      }
      // MapTiler's street style tilts road/place labels to lie flat on the
      // map plane, which reads fine top-down but turns into squashed,
      // hard-to-read text at this component's pitch. Force every label to
      // stay upright and face the viewport instead, regardless of the
      // camera's pitch/bearing.
      for (const layer of style.layers) {
        if (layer.type !== 'symbol') continue;
        map.setLayoutProperty(layer.id, 'text-pitch-alignment', 'viewport');
        map.setLayoutProperty(layer.id, 'text-rotation-alignment', 'viewport');
      }
      setReady(true);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Intentionally mount-only — markers/camera are updated imperatively in
    // the effects below rather than re-creating the whole map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Destination marker — always present.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!destMarkerRef.current) {
      destMarkerRef.current = new Marker({ element: pinEl('#1E4BB8'), anchor: 'bottom' })
        .setLngLat([destination.longitude, destination.latitude])
        .addTo(map);
    } else {
      destMarkerRef.current.setLngLat([destination.longitude, destination.latitude]);
    }
  }, [ready, destination.latitude, destination.longitude]);

  // "You" marker + fetching a real route once both points exist.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    if (!you) {
      youMarkerRef.current?.remove();
      youMarkerRef.current = null;
      setRoute(null);
      return;
    }

    if (!youMarkerRef.current) {
      youMarkerRef.current = new Marker({ element: pinEl('#16A34A'), anchor: 'bottom' })
        .setLngLat([you.longitude, you.latitude])
        .addTo(map);
    } else {
      youMarkerRef.current.setLngLat([you.longitude, you.latitude]);
    }

    // fitBounds's own camera-solving math (which factors in this map's
    // pitch) was sending the camera to a near-zero, whole-world zoom for a
    // tiny two-pin box instead of framing it tightly — removing `pitch`
    // from its options didn't resolve it either. Rather than keep chasing
    // that black box, frame the two pins ourselves: center on their
    // midpoint and pick a zoom from the real straight-line distance between
    // them, same idea fitBounds is supposed to do, just without whatever
    // edge case was breaking it.
    const midLng = (you.longitude + destination.longitude) / 2;
    const midLat = (you.latitude + destination.latitude) / 2;
    const km = haversineKm(you, destination);
    const zoom = km < 0.5 ? 16 : km < 2 ? 15 : km < 5 ? 14 : km < 15 ? 12.5 : km < 50 ? 10 : 7;
    map.easeTo({ center: [midLng, midLat], zoom, duration: 900 });

    if (!accessToken) return;
    let cancelled = false;
    getRoute(you, destination, accessToken)
      .then((r) => {
        if (!cancelled) setRoute(r);
      })
      .catch(() => {
        // No route line, no ETA chip — the two pins and the fitted camera
        // still show the relationship between them.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, accessToken, you?.latitude, you?.longitude, destination.latitude, destination.longitude]);

  // Route line as a GeoJSON source/layer, animated in once it arrives.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const data: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: route?.geometry ?? [] },
    };
    const existing = map.getSource('route') as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(data);
    } else if (route) {
      map.addSource('route', { type: 'geojson', data });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#1E4BB8', 'line-width': 4, 'line-opacity': 0.85 },
      });
    }
  }, [ready, route]);

  return (
    <div className={`relative w-full overflow-hidden ${heightClassName}`}>
      <div ref={containerRef} className="w-full h-full" />
      {route && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-3 z-[1000] bg-white rounded-pill shadow-card px-3.5 h-9 flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Navigation className="w-3.5 h-3.5 text-brand shrink-0" />
          {(route.distance_meters / 1000).toFixed(1)} km · {formatEta(route.duration_seconds)}
        </div>
      )}
    </div>
  );
}
