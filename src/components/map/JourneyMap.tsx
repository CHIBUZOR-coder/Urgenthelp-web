import { useCallback, useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Clock, LocateFixed } from 'lucide-react';
import type { RouteResponse } from '@/lib/api';
import { isValidNavCoordinate } from '@/lib/navigation';

// Without this, MapLibre requests its background worker from a hardcoded
// unbundled path (/assets/maplibre-gl-worker.mjs) that Vite never actually
// emits — Vercel's SPA catch-all then serves index.html for that 404 instead
// of a real 404, and the browser rejects it for the wrong MIME type. Pointing
// it at the `?url` import makes Vite bundle the real worker file and gives
// MapLibre its real, hashed, deployed path. Tile parsing happens in that
// worker, so without this the map initializes (controls, attribution) but no
// tile ever renders.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

export const DEFAULT_MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const ROUTE_SOURCE_ID = 'journey-route';
const ROUTE_SOLID_LAYER_ID = 'journey-route-solid';
const ROUTE_FALLBACK_LAYER_ID = 'journey-route-fallback';
const INTERPOLATION_DURATION_MS = 750;

export interface JourneyDestination {
  latitude: number;
  longitude: number;
  label?: string | null;
}

// A one-shot GPS read has no heading/speed — those only come from a
// continuously-tracked helper location. Both are optional here so this
// component works for either case without the caller faking them.
export interface HelperLocation {
  latitude: number;
  longitude: number;
  heading?: number | null;
  speed_mps?: number | null;
  updated_at?: string;
}

export interface JourneyMapProps {
  destination: JourneyDestination;
  helperLocation?: HelperLocation | null;
  route?: RouteResponse | null;
  isLocationStale?: boolean;
  locationAgeSeconds?: number | null;
  // Replaces (not appends to) the wrapper's default rounded/bordered-card
  // look — pass e.g. "bg-slate-100" for a flush, edge-to-edge embed.
  className?: string;
  heightClassName?: string;
}

interface AnimatedMarkerState {
  lng: number;
  lat: number;
  heading: number;
}

interface GeoJsonLineStringFeature {
  type: 'Feature';
  properties: Record<string, never>;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export function getMapStyleUrl(): string {
  const configured = import.meta.env.VITE_MAP_STYLE_URL;
  return typeof configured === 'string' && configured.trim().length > 0
    ? configured.trim()
    : DEFAULT_MAP_STYLE_URL;
}

export function interpolateShortestHeading(fromDeg: number, toDeg: number, t: number): number {
  const start = ((fromDeg % 360) + 360) % 360;
  const end = ((toDeg % 360) + 360) % 360;
  const delta = ((end - start + 540) % 360) - 180;
  return (((start + delta * t) % 360) + 360) % 360;
}

export function formatRelativeAge(seconds: number | null | undefined): string {
  const safeSeconds =
    typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? Math.floor(seconds)
      : 30;
  if (safeSeconds < 60) {
    return `${safeSeconds}s`;
  }
  const minutes = Math.floor(safeSeconds / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  return `${hours}h`;
}

function buildRouteFeature(route: RouteResponse | null | undefined): GeoJsonLineStringFeature {
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: route?.geometry ? route.geometry : [],
    },
  };
}

function createDestinationMarkerElement(label?: string | null): HTMLDivElement {
  const el = document.createElement('div');
  el.className =
    'flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-rose-600 text-white shadow-md';
  el.setAttribute('aria-label', label ? `Destination: ${label}` : 'Destination');
  el.innerHTML =
    '<span class="block h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true"></span>';
  return el;
}

function createHelperMarkerElement(): { root: HTMLDivElement; arrow: HTMLDivElement } {
  const root = document.createElement('div');
  root.className =
    'flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#1E4BB8] text-white shadow-lg';
  root.setAttribute('aria-label', 'Helper live location');

  const arrow = document.createElement('div');
  arrow.className = 'flex h-full w-full items-center justify-center transition-none';
  arrow.innerHTML =
    '<svg viewBox="0 0 24 24" class="h-4 w-4 fill-current" aria-hidden="true"><path d="M12 2L19 21L12 17L5 21L12 2Z"/></svg>';
  root.appendChild(arrow);

  return { root, arrow };
}

export function JourneyMap({
  destination,
  helperLocation = null,
  route = null,
  isLocationStale = false,
  locationAgeSeconds = null,
  className = 'rounded-2xl border border-line bg-slate-100',
  heightClassName = 'h-72',
}: JourneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const isMapLoadedRef = useRef<boolean>(false);

  const destinationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const destinationMarkerElRef = useRef<HTMLDivElement | null>(null);
  const helperMarkerRef = useRef<maplibregl.Marker | null>(null);
  const helperArrowRef = useRef<HTMLDivElement | null>(null);
  const helperAnimStateRef = useRef<AnimatedMarkerState | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const routeRef = useRef<RouteResponse | null>(route);
  routeRef.current = route;

  const destinationRef = useRef<JourneyDestination>(destination);
  destinationRef.current = destination;

  const helperLocationRef = useRef<HelperLocation | null>(helperLocation);
  helperLocationRef.current = helperLocation;

  const hasFittedMultiPointRef = useRef<boolean>(false);

  const syncRouteLayer = useCallback((map: maplibregl.Map, activeRoute: RouteResponse | null) => {
    if (!isMapLoadedRef.current) return;

    const source = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (source && typeof source.setData === 'function') {
      source.setData(buildRouteFeature(activeRoute));
    }

    const hasCoordinates = Boolean(activeRoute && activeRoute.geometry.length >= 2);
    const isFallback = Boolean(activeRoute?.is_fallback);

    if (map.getLayer(ROUTE_SOLID_LAYER_ID)) {
      map.setLayoutProperty(
        ROUTE_SOLID_LAYER_ID,
        'visibility',
        hasCoordinates && !isFallback ? 'visible' : 'none'
      );
    }
    if (map.getLayer(ROUTE_FALLBACK_LAYER_ID)) {
      map.setLayoutProperty(
        ROUTE_FALLBACK_LAYER_ID,
        'visibility',
        hasCoordinates && isFallback ? 'visible' : 'none'
      );
    }
  }, []);

  const fitJourneyBounds = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const dest = destinationRef.current;
    const helper = helperLocationRef.current;
    const activeRoute = routeRef.current;

    const points: [number, number][] = [];
    if (isValidNavCoordinate(dest.latitude, dest.longitude)) {
      points.push([dest.longitude, dest.latitude]);
    }
    if (helper && isValidNavCoordinate(helper.latitude, helper.longitude)) {
      points.push([helper.longitude, helper.latitude]);
    }
    if (activeRoute?.geometry) {
      for (const [lng, lat] of activeRoute.geometry) {
        if (isValidNavCoordinate(lat, lng)) {
          points.push([lng, lat]);
        }
      }
    }

    if (points.length === 0) return;

    if (points.length === 1) {
      map.setCenter(points[0]);
      return;
    }

    const bounds = new maplibregl.LngLatBounds(points[0], points[0]);
    for (let i = 1; i < points.length; i += 1) {
      bounds.extend(points[i]);
    }
    map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 500 });
    hasFittedMultiPointRef.current = true;
  }, []);

  // Initialize MapLibre map once on mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialCenter: [number, number] = isValidNavCoordinate(
      destinationRef.current.latitude,
      destinationRef.current.longitude
    )
      ? [destinationRef.current.longitude, destinationRef.current.latitude]
      : [3.3792, 6.5244];

    const map = new maplibregl.Map({
      container,
      style: getMapStyleUrl(),
      center: initialCenter,
      zoom: 14,
    });
    mapRef.current = map;
    isMapLoadedRef.current = false;

    const onLoad = () => {
      isMapLoadedRef.current = true;

      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: buildRouteFeature(routeRef.current),
      });

      map.addLayer({
        id: ROUTE_SOLID_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
          visibility: 'none',
        },
        paint: {
          'line-color': '#1E4BB8',
          'line-width': 5,
          'line-opacity': 0.9,
        },
      });

      map.addLayer({
        id: ROUTE_FALLBACK_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
          visibility: 'none',
        },
        paint: {
          'line-color': '#64748B',
          'line-width': 4,
          'line-opacity': 0.85,
          'line-dasharray': [2, 2],
        },
      });

      syncRouteLayer(map, routeRef.current);
      fitJourneyBounds();
    };

    map.on('load', onLoad);

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
      destinationMarkerElRef.current = null;
      helperMarkerRef.current?.remove();
      helperMarkerRef.current = null;
      helperArrowRef.current = null;
      helperAnimStateRef.current = null;
      isMapLoadedRef.current = false;
      mapRef.current = null;
      map.remove();
    };
  }, [fitJourneyBounds, syncRouteLayer]);

  // Sync destination pin ([destLng, destLat])
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!isValidNavCoordinate(destination.latitude, destination.longitude)) {
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
      destinationMarkerElRef.current = null;
      return;
    }

    const lngLat: [number, number] = [destination.longitude, destination.latitude];
    const ariaLabel = destination.label ? `Destination: ${destination.label}` : 'Destination';
    if (!destinationMarkerRef.current) {
      const el = createDestinationMarkerElement(destination.label);
      destinationMarkerElRef.current = el;
      destinationMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(lngLat)
        .addTo(map);
    } else {
      destinationMarkerRef.current.setLngLat(lngLat);
      destinationMarkerElRef.current?.setAttribute('aria-label', ariaLabel);
    }
  }, [destination.latitude, destination.longitude, destination.label]);

  // Sync route polyline & solid/dashed styling
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    syncRouteLayer(map, route);

    if (route && route.geometry.length >= 2 && !hasFittedMultiPointRef.current) {
      fitJourneyBounds();
    }
  }, [route, syncRouteLayer, fitJourneyBounds]);

  // Smoothly interpolate helper marker position and shortest-arc heading via requestAnimationFrame
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!helperLocation || !isValidNavCoordinate(helperLocation.latitude, helperLocation.longitude)) {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      helperMarkerRef.current?.remove();
      helperMarkerRef.current = null;
      helperArrowRef.current = null;
      helperAnimStateRef.current = null;
      return;
    }

    const targetLng = helperLocation.longitude;
    const targetLat = helperLocation.latitude;
    const prevState = helperAnimStateRef.current;
    const targetHeading =
      typeof helperLocation.heading === 'number' && Number.isFinite(helperLocation.heading)
        ? helperLocation.heading
        : (prevState?.heading ?? 0);

    if (!helperMarkerRef.current) {
      const { root, arrow } = createHelperMarkerElement();
      arrow.style.transform = `rotate(${targetHeading}deg)`;
      helperArrowRef.current = arrow;
      helperMarkerRef.current = new maplibregl.Marker({ element: root })
        .setLngLat([targetLng, targetLat])
        .addTo(map);
      helperAnimStateRef.current = {
        lng: targetLng,
        lat: targetLat,
        heading: targetHeading,
      };
      if (!hasFittedMultiPointRef.current) {
        fitJourneyBounds();
      }
      return;
    }

    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    const startState: AnimatedMarkerState = prevState ?? {
      lng: targetLng,
      lat: targetLat,
      heading: targetHeading,
    };
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / INTERPOLATION_DURATION_MS));
      const eased = 1 - Math.pow(1 - progress, 3);

      const currentLng = startState.lng + (targetLng - startState.lng) * eased;
      const currentLat = startState.lat + (targetLat - startState.lat) * eased;
      const currentHeading = interpolateShortestHeading(startState.heading, targetHeading, eased);

      helperMarkerRef.current?.setLngLat([currentLng, currentLat]);
      if (helperArrowRef.current) {
        helperArrowRef.current.style.transform = `rotate(${currentHeading}deg)`;
      }
      helperAnimStateRef.current = {
        lng: currentLng,
        lat: currentLat,
        heading: currentHeading,
      };

      if (progress < 1) {
        rafIdRef.current = window.requestAnimationFrame(step);
      } else {
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = window.requestAnimationFrame(step);
  }, [helperLocation, fitJourneyBounds]);

  return (
    <div
      className={`relative w-full overflow-hidden ${heightClassName} ${className}`.trim()}
    >
      <div
        ref={containerRef}
        data-testid="journey-map-canvas"
        className="h-full w-full"
      />

      {/* Top-center status badges (stale GPS & approximate route indicator) */}
      <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2">
        {isLocationStale && (
          <div
            role="status"
            data-testid="journey-map-stale-badge"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-amber-50/95 px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm ring-1 ring-amber-200"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Last updated {formatRelativeAge(locationAgeSeconds)} ago</span>
          </div>
        )}

        {route?.is_fallback && (
          <div
            data-testid="journey-map-fallback-badge"
            className="pointer-events-auto inline-flex items-center rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200"
          >
            Approximate route
          </div>
        )}
      </div>

      {/* Bottom-right Re-center control */}
      <button
        type="button"
        onClick={fitJourneyBounds}
        aria-label="Re-center map"
        data-testid="journey-map-recenter-btn"
        className="absolute bottom-10 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow-md ring-1 ring-slate-200 transition hover:bg-white active:scale-95"
      >
        <LocateFixed className="h-4 w-4 text-[#1E4BB8]" aria-hidden="true" />
        <span>Re-center</span>
      </button>
    </div>
  );
}
