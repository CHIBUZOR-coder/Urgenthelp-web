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
- `src/screens/payment-payout.test.tsx` -- focused checkout, payment-status, and payout-history behavior tests.
- `package.json`, `vite.config.ts` -- Vitest script and jsdom test configuration.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/api.ts` -- add typed Swagger payment, summary and paginated payout calls.
- [x] `src/screens/request/Tracking.tsx`, `src/screens/request/ReviewAndPay.tsx`, `src/screens/request/PaymentFailed.tsx`, `src/screens/request/BookingConfirmed.tsx`, `src/screens/request/PayWithCash.tsx`, `src/router.tsx` -- connect eligible bookings to checkout, use returned amount/authorization URL, resume pending checkout, verify status after provider return, and disable unsupported Cash.
- [x] `src/screens/account/Bookings.tsx`, `src/screens/helper/HelperEarnings.tsx`, `src/screens/helper/HelperWithdraw.tsx` -- expose eligible payment actions/status retry and real paginated payout history; remove mock earnings chart and unsupported withdrawal claims.
- [x] `src/screens/account/Wallet.tsx` -- remove mock balance/funding success and explain the backend wallet API is a placeholder.
- [x] `src/screens/payment-payout.test.tsx`, `package.json`, `vite.config.ts` -- add tests for checkout success/retry, pending payment reuse, backend status confirmation/refresh, and payout pagination/error/empty states.

**Acceptance Criteria:**
- Given an `accepted`, `en_route`, or `in_progress` booking, when payment starts, then `/payments/initiate` supplies the amount and authorization URL used by the app.
- Given a checkout return, when status is checked, then payment is confirmed only if `/payments/bookings/{booking_id}` reports `paid`.
- Given an existing pending payment, when checkout is opened again, then the app reuses its authorization URL rather than creating another payment.
- Given a helper opens Earnings, when payout pages load, then API records and pagination replace mocks.
- Given no wallet, cash-reconciliation, or withdrawal operation exists, when those actions appear, then the app does not claim they completed or were recorded.
- Given the focused test suite runs, when payment and payout scenarios are exercised, then checkout, status refresh, and payout retry/pagination behavior pass.
- Given the changes are complete, when `npm run typecheck` and `npm run build` run, then both pass.

## Implementation Notes

- The Bookings page exposes Pay online only for eligible bookings with no recorded payment or a failed payment. Pending payments resume through their server-provided authorization URL.
- Checkout displays server-returned fees and total before navigating to the provider. The return screen displays only backend payment details and confirms success only for `paid`.
- Weekly earnings are not synthesized because the payout API exposes records, not weekly aggregates.

## Spec Change Log

- Added implementation of the payment and payout API wiring; unsupported cash and wallet actions now show unavailable states rather than mock success.
- Closed review gaps in checkout entry, server-priced confirmation, pending-payment reuse, provider-return data, and mock earnings; added focused scenario tests.

## Review Triage Log

- **false / blind-hunter 1** — Failed-payment retries are user-triggered from the explicit “Try payment again” action; the checkout request is disabled while in flight, so this code does not automatically create repeated attempts.
- **false / blind-hunter 2** — A 404 from payment summary is treated as no payment, but checkout re-fetches the booking and checks eligibility before initiating; authentication failures remain visible errors rather than 404s.
- **false / blind-hunter 3** — The approved intent explicitly uses manual refresh as the fallback; pending and unavailable states both expose a refresh action.
- **medium / patch / blind-hunter 4** — Initiation responses with `failed` or `refunded` status could expose a provider link; the implementation now only renders a link for `pending`, and a regression test covers failed status.
- **medium / patch / blind-hunter 5** — Continuing a pending payment from Bookings did not persist its booking identity; the link now stores the booking ID before provider navigation.
- **false / blind-hunter 6** — The Swagger payment contract uses NGN and kobo-denominated amounts, so the existing kobo-to-naira display matches the documented currency.
- **medium / defer / blind-hunter 7** — HelperJobs filters raw pages client-side while retaining the unfiltered total; this pre-existing pagination defect is recorded in deferred work.
- **medium / defer / blind-hunter 8** — The shared pagination hook leaves `initialLoading` set when disabled; pre-existing Bookings/HelperJobs exposure is recorded in deferred work, while Earnings now shows an explicit sign-in state.
- **medium / patch / blind-hunter 9** — Unsettled payout rows omitted their creation date; rows now show creation and settlement dates, with test assertions.
- **low / patch / blind-hunter 10** — All non-success payout states used the same neutral status color; status text now has distinct colors for pending, processing, success, and failed.
- **medium / patch / edge-case-hunter 1** — Non-pending initiation responses could still render a checkout URL; only a paid response routes to verification and only a pending response can expose checkout.
- **medium / patch / edge-case-hunter 2** — A pending record without an authorization URL had no clear recovery state; the screen now explains the missing URL, offers status refresh, and does not initiate a duplicate payment.
- **medium / patch / edge-case-hunter 3** — Overlapping status requests could let an older response replace a newer booking status; request IDs and effect cleanup now discard stale responses.
- **medium / defer / edge-case-hunter 4** — This is the same pre-existing disabled-pagination loading defect as blind-hunter 8; it is recorded once in deferred work.
- **medium / patch / edge-case-hunter 5** — This duplicates the pending-without-URL finding; the same explicit refresh-only handling addresses it.
- **medium / patch / verification-gap 1** — Payout tests previously asserted references and pagination only; tests now assert status, amount, creation/settlement dates, and failure reason.
- **medium / patch / verification-gap 2** — Failed-payment retry lacked coverage; a test now verifies that a failed record can initiate a new pending checkout.

## Verification

**Commands:**
- `npm test -- --reporter=dot` -- passed: 11 tests.
- `npm run typecheck` -- passed.
- `npm run build` -- passed; Vite reports the existing large-chunk warning.
