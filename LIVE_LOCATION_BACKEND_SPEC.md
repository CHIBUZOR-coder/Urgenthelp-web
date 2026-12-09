# Backend requirement: live helper location during a booking

## Context

The frontend now shows a real map (Leaflet + OpenStreetMap, free, no API key) on the customer's booking-tracking screen and the helper's navigate screen. Today it only shows **static** points: the job's address (always available from the booking itself) and, optionally, a one-time GPS read of whoever's looking at the screen.

There is currently **no way for the frontend to show the helper's live, moving position** — checked the full live OpenAPI spec and confirmed:
- `GET /api/v1/helpers/nearby` only returns a precomputed `distance_km` per helper, never raw coordinates.
- `PUT /api/v1/helpers/me` (helper profile update) does not accept `latitude`/`longitude` at all — only `nearest_landmark`, `bio`, `service_radius_km`, `is_available`, `availability_schedule`, `certifications`, `category_ids`.
- There is no `/bookings/{id}/location` or similar endpoint anywhere.

This spec adds that: a way for the helper's app to push their live position while traveling to a job, and for the customer's app to read it back, scoped to that one booking.

---

## 1. New endpoint: helper pushes their live location

**`POST /api/v1/bookings/{booking_id}/location`**
Auth: required (Bearer token). Only the booking's assigned helper may call this.

### Request body

```json
{ "latitude": 6.476253, "longitude": 3.630074 }
```

- `latitude` / `longitude` (floats, required): the helper's current device GPS position.

### Behavior

- Validate the authenticated user is the `helper_id` on this booking. Any other caller gets `403`.
- Only accept this while the booking is in a state where tracking makes sense — `en_route` (and probably `accepted`, since a helper might start sharing position before formally marking en-route). Reject with `409` for `completed`/`cancelled`/`disputed` bookings — no point tracking a finished job, and it avoids storing location data longer than needed.
- Store the latest position (overwrite, not an unbounded log — this is "where are they right now," not a location history/audit trail) plus a timestamp.
- Suggested: keep this on the `bookings` row itself (`helper_current_latitude`, `helper_current_longitude`, `helper_location_updated_at`) rather than a separate table — it's always exactly one row per active booking, no need for a join.

### Response

`204 No Content` is enough — the frontend doesn't need anything back from this call, it's fire-and-forget on an interval.

---

## 2. Expose it to the customer

Simplest option: **just add the three fields above to the existing `BookingResponse`** (`GET /api/v1/bookings/{booking_id}`, which the customer already polls every few seconds for status). No new read endpoint needed — the customer's app already has this poll running, it'll just start seeing populated location fields once the helper's app starts pushing.

```json
{
  "id": "...",
  "status": "en_route",
  "helper_current_latitude": 6.4780,
  "helper_current_longitude": 3.6295,
  "helper_location_updated_at": "2026-12-09T14:32:10Z",
  "...": "...rest of the existing booking fields, unchanged"
}
```

- `helper_current_latitude` / `helper_current_longitude`: `null` until the helper's app has pushed at least once.
- `helper_location_updated_at`: lets the frontend show "last updated 8s ago" and distinguish "helper hasn't shared location yet" from "helper's connection dropped a while ago."
- Only populate/return these fields for the booking's own customer and helper — not in any admin/public listing, since this is live device GPS, treat it as sensitive.

---

## 3. Suggested polling cadence

- Helper's app: push location every **~10 seconds** while the booking is `accepted`/`en_route` and the navigate screen is open. No need for anything more frequent — this is walking/driving speed, not a racing game.
- Customer's app: already polls the booking every ~3 seconds for status; it'll just read the same response's location fields, no extra request needed.
- Stop pushing/clear the stored position once the booking reaches `in_progress` (helper has arrived — no more "incoming" to track) or any terminal state.

---

## End-to-end test scenario

1. Helper accepts a booking, taps "Navigate" (marks it `en_route`), and their app starts sending `POST /bookings/{id}/location` every ~10s with their real GPS.
2. Customer, on the tracking screen, polls `GET /bookings/{id}` and should see `helper_current_latitude`/`longitude` change between polls as the helper actually moves.
3. **Pass**: the customer's map marker visibly moves toward the job address over time, with `helper_location_updated_at` staying recent (within the last ~15s).
4. Cancel or complete the booking — further `POST /bookings/{id}/location` calls from that helper for this booking should `409`, and the stored location fields should no longer matter (booking is no longer trackable).

No third-party service is involved anywhere in this — it's plain request/response against the existing API, same auth model as everything else. The map tiles stay on the free OpenStreetMap tile server the frontend already uses.
