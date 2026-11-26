---
name: Urgent Help — Onboarding & Auth Flow
status: final
updated: 2026-11-21
---

# Urgent Help — Onboarding & Auth Flow Experience Spine

> Scoped run: the full onboarding/auth flow — `/onboarding`, `/phone`, `/verify`, `/name`, `/address`, `/welcome-back`, forgot-password, and their helper-track twins — updated to specify an honesty-first loading-state system (never stuck, never guessing). The spine's original trigger was the verification screen reading as a dismissible modal rather than a step in a flow. Paired with `DESIGN.md` in this same workspace. No PRD/source doc was supplied for this run — IA and flows are reconstructed from the live routes in `src/router.tsx` and the existing screen implementations; flagged `[ASSUMPTION]` where behavior is proposed rather than observed.

## Foundation

Mobile-first responsive web (React + React Router + Tailwind). No external UI system — the app has its own primitive set (`FlowScreenShell`, `FlowHeader`) shared across every onboarding/auth/booking-wizard screen. `DESIGN.md` is the visual identity reference; this spine is the behavior reference. This spine spans three responsive breakpoints — see **Responsive & Platform** below, which is central to why the screen currently reads as a modal.

Priority for every waiting state in this flow is **honesty first** — never stuck, never guessing — ahead of perceived speed and ahead of visual craft. The full loading ladder lives in **State Patterns** below.

## Information Architecture

| Surface | Reached from | Purpose |
|---|---|---|
| `/onboarding` | `/choose-role`, `/welcome-back` ("New here?") | 3-slide value carousel → `/phone`; "I already have an account" → `/welcome-back`. No requests, no loaders |
| `/phone` | Onboarding (new) | Enter phone number to start signup |
| `/welcome-back` | Returning-user entry point | Enter phone number to log in |
| `/forgot-password` | `/welcome-back` ("Forgot password?") | Email → emailed code → new password → back to `/welcome-back` |
| `/verify` | `/phone` or `/welcome-back` | Enter the 6-digit OTP (the screen that triggered this spine) |
| `/name` | `/verify` (signup only) | Collect display name |
| `/address` | `/name` | Collect service address → `/home` |
| `/helper/onboarding` | `/choose-role` | Helper-track carousel → `/helper/phone`. No requests, no loaders |
| `/helper/phone` | Helper onboarding | Enter phone number (helper track) |
| `/helper/name` | `/helper/phone` | Collect name — **before** verification in the helper track |
| `/helper/verify` | `/helper/name` | Enter the 6-digit OTP → `/helper/services` |

`[ASSUMPTION]` The customer and helper tracks order name-collection differently relative to verification (name after verify for customers, before verify for helpers) — this spine treats that as existing, intentional product structure and designs step-count/step-dots per track rather than forcing them to match.

→ Composition reference: [`mockups/key-verify-otp.html`](mockups/key-verify-otp.html) — `/verify` at rest (mid-entry, notice banner present) and the verify-failed state, side by side. Spine wins on conflict.

## Voice and Tone

Microcopy for this flow. Brand voice lives in `DESIGN.md.Brand & Style`.

| Do | Don't |
|---|---|
| "Enter the 6-digit code" | "Verify your identity!" |
| "Sent to +234••••••33" | "We've sent you a message" (be specific — the masked number is the reassurance) |
| "This phone number already has an account. We sent a code to log you in instead." | A generic "Error" or silent redirect |
| "Didn't get it? Resend in 0:35" → "Resend code" | "Resend" with no countdown context |
| "Could not verify code. Please try again." | Exposing raw API/network error text |
| Step-specific in-flight labels ("Checking…", "Verifying…", "Creating account…", "Logging in…", "Sending…", "Resetting…", "Saving…") | A generic "Please wait…" swapped in for every step |
| "Still working…" — only once a request passes ~3s | "Hang tight…" / "Loading…" that never names an end |
| The API's own failure text ("The request took too long. Please try again.") + Retry | "Error 504", "Something went wrong", or a spinner that never stops |

## Component Patterns

Behavioral. Visual specs live in `DESIGN.md.Components`.

| Component | Use | Behavioral rules |
|---|---|---|
| Header nav | Top of every auth screen | **Back only.** The forward chevron (`navigate(1)`, browser-history-forward) is removed from this flow — it has no flow meaning on a verification gate and reads as a skip/close control. See Inspiration & Anti-patterns. |
| Step dots | Replaces header's second slot | Shows position in the current track's sequence (3 steps for customer signup: phone → verify → name/address; 2 for login: phone → verify; helper track counts its own). Wired via `FlowHeader`'s existing `step`/`totalSteps` props — not new UI, just newly used on this screen. |
| OTP digit box | `/verify`, `/helper/verify` | Auto-advances focus on digit entry (existing behavior, keep). **New:** paste anywhere in the group distributes up to 6 digits across the boxes in order, then focuses the last filled box (or box 6 if all filled). **New:** auto-submits once all 6 digits are filled — no separate tap required unless the submit fails, in which case control returns to manual Verify. |
| Secondary action pill | Below the digit box group — Resend link + WhatsApp pill | Both are secondary to Verify — rendered with less visual weight (see `DESIGN.md.button-secondary-pill`) and grouped together as "alternate ways to get a code," not treated as additional steps in the flow. |
| Notice banner | `/verify` only, conditional | Renders only when the flow has something contextual to explain (e.g. redirected from signup to login). Must be announced to assistive tech on mount (see Accessibility Floor) since it can appear after navigation without a full page reload. |
| Async primary button | Every step with a submit request (`/phone`, `/verify`, `/name`, `/address`, `/welcome-back`, `/forgot-password`, helper twins) | **Disabled for the full flight** — real `disabled` attribute + 40% opacity, so double-tap is impossible (the concrete gap at `YourAddress.tsx:121`). Label swaps to a spinner + the step's progressive label; fill and shape never change. Re-enabled only after the triggering request resolves. Visual spec: `DESIGN.md.Async primary button`. |
| Spinner | During any in-flight request | Renders only while a real request is in flight — never on a timer, never at rest. 16px inside the primary button, 14px for standalone spins (Resend, "Use my location"). Its container carries `role="status"` + sr-only text; the icon itself may stay `aria-hidden`. Visual spec: `DESIGN.md.Spinner`. |
| Status region | Adjacent to the async primary button (the slot the inline error occupies today) | The flow's live region: `role="status"` + sr-only text mirroring the in-flight label; at ~3s it adds the visible "Still working…" beat; on failure it yields to the inline error + Retry. Visual spec: `DESIGN.md.Status region`. |
| Inline error + Retry | Every async action on failure or timeout | Danger text (`aria-live="polite"`) saying what happened, plus a brand-blue Retry that re-fires the same request with input preserved. Retry itself runs the async pattern — disabled while its own flight is in progress. Visual spec: `DESIGN.md.Inline error + Retry`. |

## State Patterns

| State | Surface | Treatment |
|---|---|---|
| Entering digits | OTP group | Active box gets the focus-state border — see `DESIGN.md.otp-digit-box`; filled boxes keep the idle border once focus moves on. |
| All 6 digits filled | OTP group | Auto-submit fires immediately; Verify button shows `Verifying…` and disables. |
| Verify fails | OTP group | All 6 boxes clear, focus returns to box 1, an inline error message (red text) appears below the group, error is announced via `aria-live="polite"`. No auto-clear of the phone number or notice banner — only the code resets. |
| Resend cooldown active | Secondary actions | Countdown text only (`Resend in 0:35`), no tappable "Resend" control until it reaches 0. |
| Resend available | Secondary actions | "Resend code" becomes a tappable brand-blue link; tapping restarts the cooldown and shows a transient `Resending…` label. |
| Resend fails | Secondary actions | Same inline error message (red text) as verify failure; code boxes are untouched. |
| Redirected with context | `/verify` on load; `/welcome-back` on load | Notice banner renders above the digit group, announced on mount. |
| In-flight (0s) | Every async action in the flow | Spinner + step label inside the primary button; button disabled; **no navigation** until the triggering request resolves. |
| Still working (~3s) | Status region | "Still working…" beat in Ink Soft below the action; spinner continues; announced through the `role="status"` region. Input stays visible and untouched. |
| Timeout / failure | Every async action | `REQUEST_TIMEOUT_MS` (15s, `src/lib/api.ts`) aborts the request → inline danger error + Retry above the button; the user stays on the step. Phone, name, address, email and password are all preserved — only the OTP code clears (existing verify-fail state). Network/API errors land in the same rung. |
| Retry | Inline error + Retry | Re-fires the same request; the ladder restarts at rung one (spinner). A second failure lands in the same place — never a dead end, never a spinner with no exit. |
| Disabled for flight | Async primary button | 40% opacity + `disabled` attribute for the entire flight; visual state and assistive-tech state are the same state. |
| No fake latency | This whole flow | Banned: `setTimeout`-driven loaders (Home/Bookings/Wallet). Every spinner maps to a real in-flight request; surfaces with no request (`/onboarding`, `/helper/onboarding`, `/helper/phone`'s local-only continue) show no spinner at all. |
| Profile fetch after OTP `[ASSUMPTION]` | `/verify` → `/address`; `/helper/verify` → `/helper/services` | `AuthContext.profileLoading` (GET `/users/me`) runs in the background once tokens land and is not surfaced in the UI. Spec keeps it there and gates navigation on the triggering request only; if review wants honesty over speed here, the next lever is a brief profile-ready gate before routing. |
| Geolocation unavailable `[ASSUMPTION]` | `/address` — "Use my location" | On permission-denied or timeout the spinner stops and an inline honest message appears ("Couldn't get your location — type it instead."); the address field is untouched. Today the failure is silent — the button just resets. |
| Reset cooldown | `/forgot-password` | Server "wait N seconds" response → cooldown countdown, action label becomes "Try again in Ns"; no inline error for a rate-limit (matches the OTP resend pattern). |

## Interaction Primitives

- Tap/type to fill digit boxes; auto-advance per digit (existing).
- Paste into any digit box distributes the clipboard's digits across the group from box 1 (new — see Component Patterns).
- Auto-submit on the 6th digit; manual Verify tap remains available as a fallback whenever auto-submit doesn't fire (e.g. the 6th digit was reached by individually editing an earlier box after an error).
- Back (header) always returns to the previous step in *this* flow's sequence, not generic browser history.
- **No navigation during flight.** The route onward (`/name`, `/verify`, `/address`, `/home`, `/helper/services`…) fires only after the triggering request resolves — steps can never race the response, and a failure leaves the user exactly where they were.
- **No fake latency.** Banned: `setTimeout`-driven loaders (the Home/Bookings/Wallet pattern). Every spinner maps to a real in-flight request; screens with no request show no spinner.
- **Banned in this flow:** auto-dismiss-on-outside-tap or swipe-to-dismiss (this is a required step, not an overlay — it must not behave like one).

## Accessibility Floor

Behavioral. Visual contrast lives in `DESIGN.md`.

- Each OTP digit box is a labelled input (`aria-label="Digit N of 6"`) — not just a bare styled `<input>` — so screen readers announce position, not just "edit text."
- The notice banner and inline error text are both `aria-live="polite"` regions so they're announced without requiring the user to navigate to them.
- Tap targets: digit boxes (56px) and the header nav circle (44px) already clear the 44×44 floor — preserve this, don't shrink either for layout reasons.
- The secondary action pill (Resend / WhatsApp) remains reachable by keyboard tab order immediately after the digit box group, before the primary Verify button.
- `:focus-visible` ring (existing, brand-blue, 2px) must remain visible on every interactive element in this flow, including the newly-added step dots if they ever become tappable (`[ASSUMPTION]` — current design treats dots as display-only, not navigation).
- **Async progress must be announced.** Every spinner container (inside the primary button, and standalone spins like "Resending…" / "Locating…") carries `role="status"` with sr-only text mirroring the in-flight label. `src/components/Spinner.tsx` is currently `aria-hidden` with no live region, so a screen-reader user hears nothing until an error appears — the status region fixes that; the icon itself may stay `aria-hidden`.
- The ~3s "Still working…" beat and the timeout/failure error update inside polite live regions (`role="status"` / `aria-live="polite"`), so they're announced without moving focus and without interrupting typing.
- Disabled primary buttons expose the real `disabled` attribute for the whole flight — assistive tech announces them unavailable; the 40% opacity is only the visual half of that state.

## Inspiration & Anti-patterns

- **Rejected — forward chevron as a flow-progress control:** the existing `FlowHeader` reuses a left/right chevron pair (Back / Forward) that reads like a stepper or a modal's paging control, but Forward is wired to raw browser history (`navigate(1)`), not "next step." On a required verification gate this creates a false affordance — it looks like it might skip or dismiss the step. Removed from this flow; replaced by step dots, which communicate position without implying an escape hatch.
- **Lifted from native OTP patterns (iOS/Android SMS autofill):** paste-to-fill and auto-submit-on-complete are standard on mobile OTP inputs and are the reason users expect to barely touch this screen at all — adopted here even though the app is web-first, because the behavior costs nothing on desktop and matches muscle memory on mobile.
- **Rejected — skeleton-first and consistency-first loading:** the priority order for this flow was chosen explicitly — honesty first (never stuck, never guessing), ahead of perceived speed and ahead of visual craft — over both alternatives. Skeletons imply data that may not exist and delay the failure signal; consistency with screens that fake latency would import the problem, not solve it.
- **Rejected — fake-latency loaders:** `setTimeout`-driven spinners (as on Home/Bookings/Wallet) make a promise the network didn't keep. In an auth flow — where the user is waiting on SMS, passwords and account creation — an unbound loader is the difference between "slow" and "stuck."

## Responsive & Platform

This is the direct source of the "looks like a modal" read, so it's spelled out explicitly:

- **Mobile (< md):** full-bleed, no card chrome — correctly reads as a page.
- **`md` (tablet):** `FlowScreenShell` renders the screen as a centered card with rounded corners and a drop shadow, floating on the plain `surface` background with nothing else visible behind it. This is the breakpoint where the modal misread happens — there is no persistent app chrome (no header bar, no dimmed "page" context) to anchor the card as "a step," so it defaults to reading as "a dialog that popped up." The step-dots fix (Component Patterns, above) is the primary mitigation at this breakpoint; it does not require touching `FlowScreenShell` itself.
- **`lg`+ (desktop):** splits into a persistent brand panel (left) + content pane (right), card chrome removed entirely. This breakpoint does not have the modal problem — the brand panel provides the "you're inside the app" anchor that `md` lacks.

`[ASSUMPTION]` No change to `FlowScreenShell`'s card chrome is proposed in this run — the step-dots + header-nav fix is treated as sufficient to resolve the modal misread at `md` without touching the shared shell used by every onboarding/auth/booking screen. If dots alone don't resolve it in review, the next lever is `FlowScreenShell` itself, which is out of scope here since it's shared well beyond auth.

## Key Flows

### Flow 1 — Returning user logs back in (Ada, outside in the rain, phone one-handed)

1. Ada opens the app, lands on `/welcome-back`, enters her phone number.
2. Routed to `/verify`. Header shows Back + 2 step dots (phone → verify), no forward control.
3. SMS arrives; her OS offers autofill, or she pastes the code from the message app, and the digits distribute across all 6 boxes in one motion.
4. **Climax:** the 6th digit lands, the group auto-submits without her needing to find and tap Verify — by the time she'd have reached for the button, she's already on `/home`.

Failure: wrong/expired code → boxes clear, focus returns to box 1, an inline error message (red text) explains it, she retypes manually; Verify remains tappable throughout so she's never stuck waiting on auto-submit alone.

### Flow 2 — New customer signs up, number turns out to already exist (Tunde, trying to book a plumber fast)

1. Tunde enters his phone number at `/phone`, expecting to create a new account.
2. Backend recognizes the number; `/verify` loads with the notice banner: "This phone number already has an account. We sent a code to log you in instead." — announced via `aria-live` so he doesn't have to notice it visually first.
3. He enters the code (manually or by pasting).
4. **Climax:** auto-submit fires, and because the system silently routed him to login rather than erroring out, he lands on `/home` already signed in to his existing account — no dead end, no "account already exists, please log in" error page to back out of.

Edge case: `[ASSUMPTION]` if he instead intends to create a second account on a shared family phone, this flow has no escape hatch from the notice — only "Change" (different number). Flagged as an open question for product, not resolved by this spine.

### Flow 3 — Address save times out and recovers (Tunde, continuing from signup, signal dropping in Lekki)

*Exercises the pending `PUT /api/v1/users/me` save at `YourAddress.tsx:121` — the wiring is a separate build task; this spine is its loading-state contract.*

1. Tunde's signup continues past `/verify` to `/name`, then `/address`, with his address line already filled in.
2. He taps **Save address**. The button disables instantly (40% opacity), its label swaps to a spinner + "Saving…", and nothing navigates — he is still on `/address`.
3. At ~3 seconds the status region adds "Still working…" — the wait is visible and named rather than a spinner that could mean anything. His address line, landmark and save-as chips are untouched.
4. **Climax:** at 15 seconds the request aborts. The spinner stops, the inline danger error ("The request took too long. Please try again.") and a **Retry** affordance appear above the button, and every field is exactly as he left it. He taps Retry; the button returns to the disabled spinner state, the ladder restarts at rung one, and this time it resolves — he lands on `/home` with his address intact.

Failure: the retry fails again → error and Retry stay put, input still preserved, and he can edit the address or try once more — he is never left on a spinner that never ends, and never routed onward on an unresolved request.
