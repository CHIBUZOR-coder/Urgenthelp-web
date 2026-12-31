/**
 * Shared ETA and distance formatters for Customer and Helper live tracking views.
 * Pure functions so both screens render identical arrival metrics from `tracking.route`.
 */

export function formatEta(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return '< 1 min';
  }
  const totalMinutes = Math.round(durationSeconds / 60);
  if (totalMinutes < 1) {
    return '< 1 min';
  }
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

export function formatDistance(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return '0 m';
  }
  const roundedMeters = Math.round(distanceMeters);
  if (roundedMeters < 1000) {
    return `${roundedMeters} m`;
  }
  const km = distanceMeters / 1000;
  // 9.95 rather than 10 — toFixed(1) would otherwise round 9.95-9.99km up to
  // "10.0 km" while this branch is still picking the one-decimal format.
  return km >= 9.95 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}
