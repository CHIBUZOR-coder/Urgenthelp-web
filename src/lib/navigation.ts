// Pure external navigation deep-link builders for handing a job address off
// to Google Maps/Waze for turn-by-turn directions. Rejects Null Island
// (0, 0), NaN/Infinity, and out-of-range WGS84 coordinates.

export function isValidNavCoordinate(latitude: number, longitude: number): boolean {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return false;
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return false;
  }
  if (latitude === 0 && longitude === 0) {
    return false;
  }
  return true;
}

export function buildGoogleMapsNavUrl(latitude: number, longitude: number): string | null {
  if (!isValidNavCoordinate(latitude, longitude)) {
    return null;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`;
}

export function buildWazeNavUrl(latitude: number, longitude: number): string | null {
  if (!isValidNavCoordinate(latitude, longitude)) {
    return null;
  }
  return `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`;
}
