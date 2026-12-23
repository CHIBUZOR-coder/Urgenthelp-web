import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => {
  const mapInstances: Array<{
    options: Record<string, unknown>;
    loadHandlers: Array<() => void>;
    sources: Map<string, { setData: ReturnType<typeof vi.fn>; data: unknown }>;
    layers: Map<string, Record<string, unknown>>;
    addSource: ReturnType<typeof vi.fn>;
    getSource: ReturnType<typeof vi.fn>;
    addLayer: ReturnType<typeof vi.fn>;
    getLayer: ReturnType<typeof vi.fn>;
    setLayoutProperty: ReturnType<typeof vi.fn>;
    fitBounds: ReturnType<typeof vi.fn>;
    setCenter: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    triggerLoad: () => void;
  }> = [];

  const markerInstances: Array<{
    element?: HTMLElement;
    lngLat: [number, number] | null;
    setLngLat: ReturnType<typeof vi.fn>;
    addTo: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  }> = [];

  const boundsInstances: Array<{
    points: Array<[number, number]>;
    extend: ReturnType<typeof vi.fn>;
  }> = [];

  class MockMap {
    options: Record<string, unknown>;
    loadHandlers: Array<() => void> = [];
    sources = new Map<string, { setData: ReturnType<typeof vi.fn>; data: unknown }>();
    layers = new Map<string, Record<string, unknown>>();

    addSource = vi.fn((id: string, sourceDef: { data?: unknown }) => {
      const setData = vi.fn((nextData: unknown) => {
        const existing = this.sources.get(id);
        if (existing) existing.data = nextData;
      });
      this.sources.set(id, { setData, data: sourceDef.data });
    });

    getSource = vi.fn((id: string) => this.sources.get(id));

    addLayer = vi.fn((layerDef: Record<string, unknown>) => {
      this.layers.set(String(layerDef.id), layerDef);
    });

    getLayer = vi.fn((id: string) => this.layers.get(id));

    setLayoutProperty = vi.fn();
    fitBounds = vi.fn();
    setCenter = vi.fn();
    remove = vi.fn();

    constructor(options: Record<string, unknown>) {
      this.options = options;
      mapInstances.push(this);
    }

    on(event: string, handler: () => void) {
      if (event === 'load') {
        this.loadHandlers.push(handler);
      }
      return this;
    }

    triggerLoad() {
      for (const handler of this.loadHandlers) {
        handler();
      }
    }
  }

  class MockMarker {
    element?: HTMLElement;
    lngLat: [number, number] | null = null;

    setLngLat = vi.fn((coords: [number, number]) => {
      this.lngLat = coords;
      return this;
    });

    addTo = vi.fn(() => this);
    remove = vi.fn();

    constructor(options?: { element?: HTMLElement }) {
      this.element = options?.element;
      markerInstances.push(this);
    }
  }

  class MockLngLatBounds {
    points: Array<[number, number]> = [];

    extend = vi.fn((point: [number, number]) => {
      this.points.push(point);
      return this;
    });

    constructor(sw?: [number, number], ne?: [number, number]) {
      if (sw) this.points.push(sw);
      if (ne) this.points.push(ne);
      boundsInstances.push(this);
    }
  }

  return {
    mapInstances,
    markerInstances,
    boundsInstances,
    MockMap,
    MockMarker,
    MockLngLatBounds,
  };
});

vi.mock('maplibre-gl', () => ({
  Map: mockState.MockMap,
  Marker: mockState.MockMarker,
  LngLatBounds: mockState.MockLngLatBounds,
  setWorkerUrl: vi.fn(),
}));

vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: 'mock-worker-url' }));

import {
  DEFAULT_MAP_STYLE_URL,
  JourneyMap,
  formatRelativeAge,
  interpolateShortestHeading,
} from './JourneyMap';

describe('JourneyMap', () => {
  beforeEach(() => {
    mockState.mapInstances.length = 0;
    mockState.markerInstances.length = 0;
    mockState.boundsInstances.length = 0;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('initializes MapLibre with default OpenFreeMap Liberty style URL, attribution enabled, and passes [lng, lat] to destination marker', () => {
    const { rerender, unmount } = render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792, label: 'Victoria Island' }}
      />
    );

    expect(mockState.mapInstances).toHaveLength(1);
    const map = mockState.mapInstances[0];
    expect(map.options.style).toBe(DEFAULT_MAP_STYLE_URL);
    expect(map.options.center).toEqual([3.3792, 6.5244]);
    expect(map.options.attributionControl).toBeUndefined();

    // Destination marker uses [longitude, latitude] order and updates aria-label when label changes
    expect(mockState.markerInstances).toHaveLength(1);
    expect(mockState.markerInstances[0].setLngLat).toHaveBeenCalledWith([3.3792, 6.5244]);
    expect(mockState.markerInstances[0].element?.getAttribute('aria-label')).toBe(
      'Destination: Victoria Island'
    );

    rerender(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792, label: 'Lekki Phase 1' }}
      />
    );
    expect(mockState.markerInstances[0].element?.getAttribute('aria-label')).toBe(
      'Destination: Lekki Phase 1'
    );

    unmount();
    expect(map.remove).toHaveBeenCalledTimes(1);
    expect(mockState.markerInstances[0].remove).toHaveBeenCalledTimes(1);
  });

  it('uses VITE_MAP_STYLE_URL when configured', () => {
    vi.stubEnv('VITE_MAP_STYLE_URL', 'https://tiles.example.com/custom-style.json');

    render(<JourneyMap destination={{ latitude: 6.5244, longitude: 3.3792 }} />);

    expect(mockState.mapInstances[0].options.style).toBe('https://tiles.example.com/custom-style.json');
  });

  it('renders solid road route when is_fallback is false and dashed fallback route when is_fallback is true', () => {
    const roadRoute = {
      distance_meters: 1500,
      duration_seconds: 300,
      geometry: [
        [3.37, 6.52],
        [3.3792, 6.5244],
      ] as [number, number][],
      is_fallback: false,
    };

    const { rerender } = render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        route={roadRoute}
      />
    );

    const map = mockState.mapInstances[0];
    act(() => {
      map.triggerLoad();
    });

    // Verify dashed fallback layer was registered with line-dasharray
    const fallbackLayer = map.layers.get('journey-route-fallback') as {
      paint?: Record<string, unknown>;
    };
    expect(fallbackLayer?.paint?.['line-dasharray']).toEqual([2, 2]);

    // Verify raw [lng, lat] coordinates passed untouched into GeoJSON LineString
    const source = map.sources.get('journey-route');
    expect(source?.data).toEqual({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [3.37, 6.52],
          [3.3792, 6.5244],
        ],
      },
    });

    expect(map.setLayoutProperty).toHaveBeenCalledWith('journey-route-solid', 'visibility', 'visible');
    expect(map.setLayoutProperty).toHaveBeenCalledWith('journey-route-fallback', 'visibility', 'none');
    expect(screen.queryByTestId('journey-map-fallback-badge')).toBeNull();

    // Switch to fallback route -> dashed layer visible, solid hidden, approximate-route badge shown
    rerender(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        route={{ ...roadRoute, is_fallback: true }}
      />
    );

    expect(map.setLayoutProperty).toHaveBeenCalledWith('journey-route-solid', 'visibility', 'none');
    expect(map.setLayoutProperty).toHaveBeenCalledWith('journey-route-fallback', 'visibility', 'visible');
    expect(screen.getByTestId('journey-map-fallback-badge').textContent).toContain('Approximate route');
  });

  it('displays stale badge when isLocationStale is true while keeping helper marker visible', () => {
    render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={{
          latitude: 6.52,
          longitude: 3.37,
          heading: 90,
          speed_mps: 4,
          updated_at: '2026-12-09T11:59:00.000Z',
        }}
        isLocationStale={true}
        locationAgeSeconds={45}
      />
    );

    expect(screen.getByTestId('journey-map-stale-badge').textContent).toContain('Last updated 45s ago');
    // Both destination and helper markers remain present
    expect(mockState.markerInstances).toHaveLength(2);
    expect(mockState.markerInstances[1].setLngLat).toHaveBeenCalledWith([3.37, 6.52]);
  });

  it('interpolates helper marker position and shortest-arc heading via rAF and cleans up when helperLocation becomes null or unmounts', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    const cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { rerender, unmount } = render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={{
          latitude: 6.52,
          longitude: 3.37,
          heading: 350,
          speed_mps: 5,
          updated_at: '2026-12-09T12:00:00.000Z',
        }}
      />
    );

    const helperMarker = mockState.markerInstances[1];
    helperMarker.setLngLat.mockClear();

    rerender(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={{
          latitude: 6.522,
          longitude: 3.375,
          heading: 10,
          speed_mps: 5,
          updated_at: '2026-12-09T12:00:03.000Z',
        }}
      />
    );

    expect(rafSpy).toHaveBeenCalledTimes(1);

    // Advance one frame partway through animation and verify intermediate [lng, lat] & shortest-arc rotation
    act(() => {
      rafCallbacks[0](performance.now() + 300);
    });
    expect(helperMarker.setLngLat).toHaveBeenCalledTimes(1);
    const [interpLng, interpLat] = helperMarker.setLngLat.mock.calls[0][0] as [number, number];
    expect(interpLng).toBeGreaterThan(3.37);
    expect(interpLng).toBeLessThan(3.375);
    expect(interpLat).toBeGreaterThan(6.52);
    expect(interpLat).toBeLessThan(6.522);

    const arrowEl = helperMarker.element?.querySelector(
      '[data-testid="journey-map-helper-arrow"]'
    ) as HTMLDivElement | null;
    expect(arrowEl?.style.display).toBe('flex');
    const transform = arrowEl?.style.transform ?? '';
    const match = /^rotate\(([-\d.]+)deg\)$/.exec(transform);
    expect(match).not.toBeNull();
    const angle = Number(match?.[1]);
    // Shortest arc from 350 -> 10 stays near 0/360 (never near 180)
    expect(angle >= 350 || angle <= 10).toBe(true);

    // Clearing helperLocation removes marker and cancels active rAF
    rerender(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={null}
      />
    );
    expect(helperMarker.remove).toHaveBeenCalledTimes(1);
    expect(cancelRafSpy).toHaveBeenCalled();

    unmount();
  });

  it('hides the directional arrow for a one-shot position with no known heading', () => {
    render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={{ latitude: 6.52, longitude: 3.37 }}
      />
    );

    const helperMarker = mockState.markerInstances[1];
    const arrowEl = helperMarker.element?.querySelector(
      '[data-testid="journey-map-helper-arrow"]'
    ) as HTMLDivElement | null;
    expect(arrowEl?.style.display).toBe('none');
    expect(helperMarker.element?.getAttribute('aria-label')).toBe('Your current location');
  });

  it('re-centers map bounds with destination, helper, and route geometry in [lng, lat] order', () => {
    render(
      <JourneyMap
        destination={{ latitude: 6.5244, longitude: 3.3792 }}
        helperLocation={{
          latitude: 6.52,
          longitude: 3.37,
          heading: 45,
          speed_mps: 3,
          updated_at: '2026-12-09T12:00:00.000Z',
        }}
        route={{
          distance_meters: 1200,
          duration_seconds: 240,
          geometry: [
            [3.37, 6.52],
            [3.375, 6.522],
            [3.3792, 6.5244],
          ],
          is_fallback: false,
        }}
      />
    );

    const map = mockState.mapInstances[0];
    map.fitBounds.mockClear();
    mockState.boundsInstances.length = 0;

    fireEvent.click(screen.getByTestId('journey-map-recenter-btn'));
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    expect(mockState.boundsInstances).toHaveLength(1);
    expect(mockState.boundsInstances[0].points).toEqual(
      expect.arrayContaining([
        [3.3792, 6.5244],
        [3.37, 6.52],
        [3.375, 6.522],
      ])
    );
  });

  it('interpolates shortest-arc headings across 0/360 wraparound and formats relative ages', () => {
    // 350° -> 10° halfway should be 0° (not 180°)
    expect(interpolateShortestHeading(350, 10, 0.5)).toBeCloseTo(0, 5);
    // 10° -> 350° halfway should also be 0°
    expect(interpolateShortestHeading(10, 350, 0.5)).toBeCloseTo(0, 5);

    expect(formatRelativeAge(45)).toBe('45s');
    expect(formatRelativeAge(125)).toBe('2m');
    expect(formatRelativeAge(3700)).toBe('1h');
  });
});
