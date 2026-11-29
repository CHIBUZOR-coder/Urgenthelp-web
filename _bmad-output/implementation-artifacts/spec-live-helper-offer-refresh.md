---
title: 'Live helper offer refresh and steady waiting state'
type: 'bugfix'
created: '2026-11-30'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context:
  - '{project-root}/src/lib/api.ts'
  - '{project-root}/src/screens/helper/HelperHome.tsx'
  - '{project-root}/src/screens/request/WaitingForHelper.tsx'
---

<frozen-after-approval reason="human-owned intent - do not modify unless human renegotiates">

## Intent

**Problem:** A helper already viewing Home does not see a newly dispatched offer because pending offers are fetched only once on mount. The customer's waiting screen has a rotating indicator and can show a broken helper avatar, making the wait feel unstable.

**Approach:** Refresh pending helper offers while Helper Home remains open, with safe cleanup and visible fetch errors. Replace the rotating waiting indicator with a static one and use the existing avatar fallback.

**Boundaries:**
- Keep using the live `GET /api/v1/helpers/me/bookings?status=matched` endpoint; the API documents that it includes pending offers.
- Preserve the existing offer acceptance and customer booking-polling lifecycle.
- Do not add a push service, change backend behavior, or infer acceptance before the API confirms it.
- Stop polling when Helper Home unmounts and avoid overlapping requests.
- Use a five-second refresh interval while the screen is open.

</frozen-after-approval>

## Implementation Notes

`HelperHome` now refreshes pending offers every five seconds while visible, prevents overlapping requests, ignores responses after unmount, and displays fetch errors. `WaitingForHelper` uses a static clock indicator and `UserAvatar` fallback. `npm run typecheck`, `npm run build`, and `git diff --check` pass. No automated test script is configured.
