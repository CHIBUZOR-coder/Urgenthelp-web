---
title: 'Manual helper selection and acceptance tracking'
type: 'feature'
created: '2026-11-29'
status: 'done'
route: 'dispatch'
baseline_commit: '389687a43321feb1c98813f565b48956c312b7d6'
review_loop_iteration: 0
context:
  - '{project-root}/progress.md'
  - '{project-root}/src/lib/api.ts'
  - '{project-root}/src/router.tsx'
---

<frozen-after-approval reason="human-owned intent - do not modify unless human renegotiates">

## Intent

**Problem:** Selecting a helper currently advances to mocked review/payment, while the API actually selects a helper by dispatching a targeted offer. The UI is not representing the required pending-offer and helper-acceptance lifecycle.

**Approach:** After manual selection, show a real waiting state and poll the booking until it is accepted, declined, cancelled, or reassigned. On acceptance, move to live status tracking; do not fake payment, en-route, or job progress.

## Boundaries & Constraints

**Always:**
- Use `POST /api/v1/bookings/{booking_id}/select-helper` for manual selection.
- Treat `matched` with a pending offer as waiting, not as accepted or assigned.
- Accept a transition to `accepted` only after `GET /api/v1/bookings/{booking_id}` confirms it.
- Preserve existing candidate, auth, and navigation patterns.
- Keep API calls cancellable when a waiting/tracking screen unmounts.
- Show a useful error state and allow retry/back navigation instead of silently failing.

**Never:**
- Route directly to payment or fake confirmation after dispatching an offer.
- Route directly to tracking solely because `select-helper` returned a `matched` booking.
- Advance tracking with timers instead of confirmed booking status.
- Add payment changes or start/complete helper actions in this slice.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Selection succeeds | Valid booking and selected candidate | Dispatch targeted offer and open waiting screen | Disable repeated selection; show API error in place |
| Helper accepts | Polled booking status becomes `accepted` | Set selected helper context and navigate to tracking | Stop polling before navigation |
| Helper declines without replacement | Polled booking has no pending offer and status is `matched` or `requested` | Return to no-helpers/result state | Preserve ability to try again |
| Booking cancelled | Polled booking status is `cancelled` or `disputed` | Leave waiting screen and show cancellation state | Provide Back to bookings |
| Job status advances | Polled status becomes `en_route` or `in_progress` | Tracking reflects the server status; move to in-progress only for `in_progress` | Stop timers and navigation loops |
| Polling fails | Network/API error | Keep waiting for transient errors; show a retry/error state for persistent failures | Do not report acceptance without a successful response |

</frozen-after-approval>

## Code Map

- `src/screens/request/Offers.tsx` -- manual card selection currently calls `selectHelperApi` and navigates to `/request/review`; route success to waiting instead.
- `src/screens/request/HelperProfile.tsx` -- profile selection uses the same API and currently has the same review navigation; route success consistently.
- `src/screens/request/Tracking.tsx` -- currently uses a fixed 3.5-second timer and mock start code/helper copy; replace with polling and status-driven content.
- `src/screens/request/NoHelpersAvailable.tsx` -- can be the destination when the offer is declined and no alternatives remain.
- `src/lib/api.ts` -- `selectHelper()`, `getBooking()`, and booking status types already cover this feature.
- `src/router.tsx` -- add and register the waiting screen route.
- `src/context/BookingRequestContext.tsx` -- retain selected helper and booking id across selection and waiting.

## Tasks & Acceptance

**Execution:**
- [x] `src/screens/request/Offers.tsx` -- after successful `selectHelperApi`, navigate to the waiting screen instead of review/payment.
- [x] `src/screens/request/HelperProfile.tsx` -- use the same post-selection waiting behavior.
- [x] `src/screens/request/WaitingForHelper.tsx` -- add a cancellable polling screen that reads live booking status and handles acceptance, decline/no-offers, cancellation, and API errors.
- [x] `src/router.tsx` -- register `/request/waiting-for-helper`.
- [x] `src/screens/request/Tracking.tsx` -- poll live booking status, remove the fake advancement timer/start code, and render accepted/en-route/in-progress transitions only from server state.
- [x] Verify `src/lib/api.ts` is sufficient; add no mock or duplicate API wrapper.

**Acceptance Criteria:**
- Given a customer selects a candidate, when the targeted offer is dispatched successfully, then the app shows waiting for helper acceptance and does not enter review/payment.
- Given the booking poll reports `accepted`, when the helper ID is confirmed, then the app opens tracking for that booking.
- Given the offer is declined and no pending offers remain, when the next poll resolves, then the app leaves waiting and offers the no-helpers retry state.
- Given a booking becomes `en_route`, `in_progress`, or `completed`, when tracking poll resolves, then tracking/in-progress/done navigation follows the server status.
- Given polling or selection fails, then the UI shows an actionable error and never falsely claims success.

## Implementation Notes

- The live API's `select-helper` endpoint dispatches an offer and does not assign the helper immediately; waiting now respects that lifecycle.
- Added optional booking ID route parameters and context recovery for listed bookings and direct navigation.
- Live polling is cancellable and keeps transient/persistent API error states separate.
- Live helper acceptance/decline was not manually available in this environment; it remains a manual verification item.

## Review Triage Log

| Verdict | Finding | Evidence |
|---------|---------|----------|
| patch | Successful selection responses were not checked | Offers and profile now validate matched vs accepted/en-route/in-progress and show an error for unexpected states |
| patch | Listed and direct-navigated bookings could lack booking ID context | Bookings sets the ID and routes with it; waiting/tracking accept optional route params |
| patch | Polling assumed `offers` was always present and accepted could lack helper assignment | Waiting now guards `offers` and requires `helper_id` for assignment transitions |
| patch | Reload could leave chat with an empty helper route | Tracking renders Message only when selectedHelper exists |
| patch | Waiting Back could return to an invalid offer screen | Waiting Back now returns to bookings |
| false | Polling should automatically recover after three failures | Spec intentionally provides a manual Retry action and persistent-error state |
| defer | 401 refresh/session-expired behavior needs a separate auth fix | Pre-existing auth-layer issue; it is not required to implement or verify the offer lifecycle |
| defer | Call action is currently inert | Pre-existing tracking UI behavior outside this server-status feature |
| defer | Test infrastructure is absent | No test script/framework exists; add coverage in a separate testing slice rather than inventing ad hoc test tooling |

## Verification

**Commands:**
- `npm run typecheck` -- expected: no TypeScript errors.
- `npm run build` -- expected: production bundle completes.

**Manual checks:**
- Select a helper with live API credentials and confirm the app remains in waiting until `GET /bookings/{id}` reports `accepted`.
- Accept or decline the offer from a helper account and confirm the customer returns to the correct server-backed state.
- Confirm no 3.5-second fake tracking transition remains.
