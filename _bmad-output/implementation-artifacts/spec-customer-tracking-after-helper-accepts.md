---
title: 'Route customers to tracking after helper acceptance'
type: 'bugfix'
created: '2026-11-30'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context:
  - '{project-root}/src/screens/request/WaitingForHelper.tsx'
  - '{project-root}/src/screens/request/Tracking.tsx'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A customer can remain on the waiting screen after a helper accepts because the booking response may not include `helper_id`, even though the booking status or an offer confirms acceptance.

**Approach:** Treat an accepted booking status or a booking's accepted offer as authoritative, and keep the customer in tracking when subsequent polls still report an accepted offer.

</frozen-after-approval>

## Implementation Notes

The waiting and tracking screens poll `GET /api/v1/bookings/{id}`. Accepted booking statuses are authoritative; accepted offers are matched to `booking.helper_id` when present, and do not require a helper ID when it is absent. Helper selection now routes directly to tracking for accepted, en-route, and in-progress responses even when `helper_id` is null. Cancellation, progress, and polling error handling remain unchanged.

Changed `WaitingForHelper.tsx`, `Tracking.tsx`, `Offers.tsx`, and `HelperProfile.tsx`. `npm run typecheck`, `npm run build`, and `git diff --check` pass; build reports the existing Vite chunk-size warning.

## Review Triage Log

| Verdict | Finding | Evidence |
|---------|---------|----------|
| patch | Selection responses with accepted status and null helper ID stayed on the candidate screen. | Offers and HelperProfile now route on accepted booking status without requiring `helper_id`. |
| false | A bookings-list entry with stale `matched` status but an accepted offer misses the handoff. | It may first open WaitingForHelper, but that screen polls immediately and routes to tracking when the accepted offer is returned. |
| defer | Tracking after a reload may not have the helper's name, avatar, or conversation context. | The offer contains only the helper ID and no customer helper-profile endpoint exists in the frontend API; recorded in `deferred-work.md`. |
| defer | Automated regression tests should cover the accepted-offer and missing-ID cases. | No test runner is configured; recorded in `deferred-work.md` for a future testing-tooling slice. |
