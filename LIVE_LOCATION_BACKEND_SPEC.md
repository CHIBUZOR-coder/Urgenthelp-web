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

---

## Part 2 (2026-12-14): matching itself has the same problem, and it's more urgent

Confirmed live with a real repro, not a hypothetical: a helper account was set up with a declared address ~8km from a customer. The helper then physically walked to stand right next to that customer, carrying the same device the helper account is logged into. The app still showed that helper as 8.19 km away, arriving in ~25 minutes — because nothing about being physically present anywhere updates what the backend thinks the helper's location is.

Checked why: there is **exactly one** lat/lng pair per helper account — `latitude`/`longitude` on their profile, set only via `PUT /api/v1/users/me` (`address_type`, `latitude`, `longitude`). Confirmed `PUT /api/v1/helpers/me`'s own schema (`UpdateHelperProfileRequest`) doesn't even accept lat/lng at all — only `nearest_landmark`, `bio`, `service_radius_km`, `is_available`, `availability_schedule`, `certifications`, `category_ids`. And both `GET /api/v1/helpers/nearby`'s `distance_km` and whatever `POST /api/v1/bookings/{booking_id}/match` uses internally can only be reading from that one declared field — there's nowhere else for them to get it from.

**Why this matters more than the tracking-map gap above:** Part 1 is about a customer watching a helper's dot move on a map *after* they're already matched — a nice-to-have. This is about whether a helper who's out working (not at the home/work address they registered with) ever gets offered nearby jobs **at all**. A helper standing next to a customer right now can be invisible to that exact match purely because they haven't manually edited their profile address recently — which nobody does while out on a job.

## What's needed

**Don't overwrite the declared address.** `address`/`address_type`/`latitude`/`longitude` on the helper profile represent a deliberately-declared home/work location with a real text label a helper reviews when they set it — silently background-overwriting it with raw GPS pings would desync the displayed address text from the coordinates behind it and corrupt the declared "service radius from home" concept. This needs a **separate** current-location concept.

**New endpoint — helper pings their current location while online:**

`POST /api/v1/helpers/me/location`
Auth required.

```json
{ "latitude": 6.476253, "longitude": 3.630074 }
```

- Store as `current_latitude`, `current_longitude`, `current_location_updated_at` — separate columns from the declared `latitude`/`longitude`, not a replacement for them.
- Makes sense to only accept this while `is_available: true` — no reason to track location for a helper who's gone offline.
- `204 No Content` response is enough.

**Matching and nearby search should prefer this when it's fresh:**

- `GET /api/v1/helpers/nearby` and `POST /api/v1/bookings/{booking_id}/match` should compute distance from `current_latitude`/`current_longitude` when it exists and is recent (suggest: updated within the last ~15–20 minutes), falling back to the declared `latitude`/`longitude` otherwise — covers a helper who went offline without their app getting a chance to say so.

**Frontend side, once this exists:** while a helper is toggled online, the app pings this endpoint every ~30–60s in the background (foreground/visible tab only, paused when backgrounded or toggled offline) — small, cheap, no UI needed, it just keeps the "where are they really" number fresh for matching.

## Test to verify it actually works

1. Helper registers with a declared address far from some test coordinate X, goes online.
2. Helper's app (or a direct API call standing in for it) pings `current_latitude`/`current_longitude` = X.
3. `GET /helpers/nearby?latitude=X&longitude=X...` should now show this helper at `distance_km: ~0`, not their declared-address distance.
4. **Pass**: the number reflects where they actually are right now, not where they said they live/work.
