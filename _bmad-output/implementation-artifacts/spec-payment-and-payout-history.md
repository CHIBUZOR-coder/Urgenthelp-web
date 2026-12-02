---
title: 'Wire payment and payout APIs'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: '03f5b00a85d3eed3ec4e1c662705c5f778a068c6'
review_loop_iteration: 0
context:
  - '{project-root}/src/lib/api.ts'
  - '{project-root}/src/screens/request/Tracking.tsx'
  - '{project-root}/src/screens/helper/HelperEarnings.tsx'
---

<frozen-after-approval reason="human-owned intent - do not modify unless human renegotiates">

## Intent

**Problem:** Card payment currently simulates success locally, and helper payout history is mock data. The live API can initialize checkout, report payment/payout status, and list payouts, but the payment screen is not connected to an eligible booking.

**Approach:** Wire Paystack checkout and payment-status retrieval to eligible bookings, and replace helper payout-history mocks with paginated API data. Preserve bank-account setup already integrated.

**Scope decisions:** Payments and payout history only; defer admin, realtime messaging, duplicate auth-email, discovery, and notification preferences. Use the provider return when configured, but verify status from the backend and offer manual refresh as fallback. Only enable provider checkout; disable Wallet and Cash until supported. Never call the Paystack webhook from the browser. Wallet is a placeholder; no cash-reconciliation, review-submission, or withdrawal operation is documented.

## Boundaries & Constraints

**Always:** Use shared auth/error handling and Swagger contracts; use server-returned amounts/status; show loading, empty and retry states; retain booking identity across provider navigation.

**Never:** Simulate a successful card charge, display mock payout data as live, claim wallet/cash/manual-withdrawal operations are API-backed, or invoke the Paystack webhook from client code.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Start checkout | Eligible booking ID | Show server amount/fees and continue to returned authorization URL | Stay on screen; show API error and allow retry |
| Return/check status | Booking ID and payment status | Show pending, paid, failed, or refunded state from payment summary | Explain unavailable status and provide retry |
| Payout history | Helper session; requested page | Render returned page, total, status and settlement details | Visible error/retry; empty state when no payouts |

</frozen-after-approval>

## Code Map

- `src/lib/api.ts` -- shared request wrapper and bank APIs; add typed payment, summary and payout calls.
- `src/screens/request/Tracking.tsx`, `src/screens/request/ReviewAndPay.tsx`, `src/screens/request/PaymentFailed.tsx`, `src/screens/request/BookingConfirmed.tsx` -- payment UX is simulated; tracking has eligible booking status and ID.
- `src/screens/account/Bookings.tsx`, `src/context/BookingRequestContext.tsx`, `src/router.tsx` -- booking navigation/identity for status lookup.
- `src/screens/helper/HelperEarnings.tsx` -- replace mock history. `HelperWithdraw.tsx` has no matching API.
- `src/screens/account/Wallet.tsx`, `src/screens/request/PayWithCash.tsx` -- mocks only; Swagger has no usable wallet or cash-reconciliation operation.
- `package.json` -- validation scripts: `npm run typecheck`, `npm run build`; no test runner is configured.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/api.ts` -- add typed Swagger payment, summary and paginated payout calls.
- [x] `src/screens/request/Tracking.tsx`, `src/screens/request/ReviewAndPay.tsx`, `src/screens/request/PaymentFailed.tsx`, `src/screens/request/BookingConfirmed.tsx`, `src/screens/request/PayWithCash.tsx`, `src/router.tsx` -- connect eligible bookings to checkout, use returned amount/authorization URL, verify status after provider return, and disable unsupported Cash.
- [x] `src/screens/account/Bookings.tsx`, `src/screens/helper/HelperEarnings.tsx`, `src/screens/helper/HelperWithdraw.tsx` -- expose payment status and real payout history; remove/disable unsupported withdrawal.
- [x] `src/screens/account/Wallet.tsx` -- remove mock balance/funding success and explain the backend wallet API is a placeholder.

**Acceptance Criteria:**
- Given an `accepted`, `en_route`, or `in_progress` booking, when payment starts, then `/payments/initiate` supplies the amount and authorization URL used by the app.
- Given a checkout return, when status is checked, then payment is confirmed only if `/payments/bookings/{booking_id}` reports `paid`.
- Given a helper opens Earnings, when payout pages load, then API records and pagination replace mocks.
- Given no wallet, cash-reconciliation, or withdrawal operation exists, when those actions appear, then the app does not claim they completed or were recorded.
- Given the changes are complete, when `npm run typecheck` and `npm run build` run, then both pass.

## Implementation Notes

## Spec Change Log

- Added implementation of the payment and payout API wiring; unsupported cash and wallet actions now show unavailable states rather than mock success.

## Review Triage Log

## Verification

**Commands:**
- `npm run typecheck` -- expected: no TypeScript errors.
- `npm run build` -- expected: production build succeeds.
