import type { BookingResponse } from './api';

// Builds a timezone-aware ISO-8601 string (e.g. "2026-11-28T09:00:00+01:00")
// from a picked date ("YYYY-MM-DD") and 24h time ("HH:mm"), using the
// browser's own local timezone offset rather than assuming one — this app's
// users are Nigeria-based (UTC+1, no DST) but the backend expects an
// explicit offset either way.
export function toScheduledAt(dateValue: string, timeValue: string): string {
  const [year, month, day] = dateValue.split('-').map(Number);
  const [hour, minute] = timeValue.split(':').map(Number);
  const local = new Date(year, month - 1, day, hour, minute, 0, 0);

  const offsetMinutes = -local.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(abs / 60)).padStart(2, '0');
  const offsetMins = String(abs % 60).padStart(2, '0');

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${sign}${offsetHours}:${offsetMins}`;
}

// `scheduled_at` isn't always present on a booking (see the field's comment
// in src/lib/api.ts) — callers fall back to created_at when this is null.
export function formatScheduleDisplay(booking: BookingResponse): string | null {
  if (!booking.scheduled_at) return null;
  const d = new Date(booking.scheduled_at);
  const datePart = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const timePart = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${datePart}, ${timePart}`;
}
