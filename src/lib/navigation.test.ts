import { describe, expect, it } from 'vitest';
import { buildGoogleMapsNavUrl, buildWazeNavUrl, isValidNavCoordinate } from './navigation';

describe('navigation deep-link builders', () => {
  describe('isValidNavCoordinate', () => {
    it('accepts valid WGS84 coordinates', () => {
      expect(isValidNavCoordinate(6.5244, 3.3792)).toBe(true);
      expect(isValidNavCoordinate(-33.8688, 151.2093)).toBe(true);
      expect(isValidNavCoordinate(90, 180)).toBe(true);
      expect(isValidNavCoordinate(-90, -180)).toBe(true);
      expect(isValidNavCoordinate(0, 3.3792)).toBe(true);
      expect(isValidNavCoordinate(6.5244, 0)).toBe(true);
    });

    it('rejects Null Island (0, 0)', () => {
      expect(isValidNavCoordinate(0, 0)).toBe(false);
    });

    it('rejects NaN and Infinity values', () => {
      expect(isValidNavCoordinate(Number.NaN, 3.3792)).toBe(false);
      expect(isValidNavCoordinate(6.5244, Number.NaN)).toBe(false);
      expect(isValidNavCoordinate(Number.POSITIVE_INFINITY, 3.3792)).toBe(false);
      expect(isValidNavCoordinate(6.5244, Number.NEGATIVE_INFINITY)).toBe(false);
    });

    it('rejects out-of-range latitude and longitude', () => {
      expect(isValidNavCoordinate(90.001, 3.3792)).toBe(false);
      expect(isValidNavCoordinate(-90.001, 3.3792)).toBe(false);
      expect(isValidNavCoordinate(6.5244, 180.001)).toBe(false);
      expect(isValidNavCoordinate(6.5244, -180.001)).toBe(false);
    });
  });

  describe('buildGoogleMapsNavUrl', () => {
    it('builds a driving directions URL for valid coordinates', () => {
      expect(buildGoogleMapsNavUrl(6.5244, 3.3792)).toBe(
        'https://www.google.com/maps/dir/?api=1&destination=6.5244,3.3792&travelmode=driving'
      );
    });

    it('returns null for Null Island, NaN, or out-of-range coordinates', () => {
      expect(buildGoogleMapsNavUrl(0, 0)).toBeNull();
      expect(buildGoogleMapsNavUrl(Number.NaN, 3.3792)).toBeNull();
      expect(buildGoogleMapsNavUrl(95, 3.3792)).toBeNull();
      expect(buildGoogleMapsNavUrl(6.5244, -200)).toBeNull();
    });
  });

  describe('buildWazeNavUrl', () => {
    it('builds a Waze navigate URL for valid coordinates', () => {
      expect(buildWazeNavUrl(6.5244, 3.3792)).toBe(
        'https://waze.com/ul?ll=6.5244,3.3792&navigate=yes'
      );
    });

    it('returns null for Null Island, NaN, or out-of-range coordinates', () => {
      expect(buildWazeNavUrl(0, 0)).toBeNull();
      expect(buildWazeNavUrl(6.5244, Number.NaN)).toBeNull();
      expect(buildWazeNavUrl(-91, 3.3792)).toBeNull();
      expect(buildWazeNavUrl(6.5244, 181)).toBeNull();
    });
  });
});
