---
name: Urgent Help — Onboarding & Auth Flow
status: final
updated: 2026-11-21
description: Full onboarding/auth flow (onboarding → phone → OTP → name → address, plus login, forgot-password, and helper-track twins) with an honesty-first loading-state system. Trustworthy, fast, low-friction — inherits the existing Urgent Help light theme; no new brand work introduced by this spine.
colors:
  brand: '#1E4BB8'
  brand-dark: '#163A94'
  surface: '#F5F6F8'
  panel: '#FFFFFF'
  panel-2: '#ECEEF1'
  ink: '#16181D'
  ink-soft: '#5B616E'
  ink-faint: '#9AA0AC'
  line: '#E7E9ED'
  danger: '#DC2626'
  notice-bg: '#EDF2FC'
typography:
  display:
    fontFamily: 'Outfit, system-ui, sans-serif'
    note: 'Headings and the OTP digits — font-display utility'
  body:
    fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif'
    note: 'Default body font, set on html/body'
  h1-auth:
    fontFamily: '{typography.display.fontFamily}'
    fontSize: 28px
    lineHeight: 32px
    letterSpacing: -0.0286em
    fontWeight: 600
rounded:
  card: 20px
  card-lg: 32px
  pill: 999px
spacing:
  screen-x: 20px
  screen-x-md: 32px
  stack-sm: 8px
  stack-md: 24px
  stack-lg: 32px
components:
  otp-digit-box:
    size: 56px
    radius: '{rounded.card}'
    background: '{colors.panel}'
    border-idle: '{colors.line}'
    border-active: '{colors.brand}'
    border-active-width: 2px
    font: '{typography.display.fontFamily}'
  header-nav-button:
    size: 44px
    radius: '{rounded.pill}'
    background: '{colors.panel}'
    border: '{colors.line}'
  step-dots:
    height: 6px
    radius: '{rounded.pill}'
    width-active: 24px
    width-inactive: 12px
    color-active: '{colors.brand}'
    color-inactive: '{colors.panel-2}'
  notice-banner:
    background: '{colors.notice-bg}'
    radius: '{rounded.card}'
    text: '{colors.ink}'
  button-primary:
    height: 56px
    radius: '{rounded.pill}'
    background: '{colors.brand}'
    text: '#FFFFFF'
    disabled-opacity: 0.4
    inflight-gap: '{spacing.stack-sm}'
    inflight-label-color: '#FFFFFF'
  button-secondary-pill:
    height: 44px
    radius: '{rounded.pill}'
    background: '{colors.panel-2}'
    text: '{colors.ink}'
  spinner:
    size: 16px
    size-sm: 14px
    color: '{colors.brand}'
    color-on-brand: '#FFFFFF'
    stroke-width: 2px
  status-region:
    text: '{colors.ink-soft}'
    text-size: 14px
    beat-delay: 3000ms
    timeout: 15000ms
  inline-error:
    text: '{colors.danger}'
    text-size: 14px
    gap: '{spacing.stack-sm}'
    retry-text: '{colors.brand}'
    retry-font-weight: 600
---

## Brand & Style

Urgent Help's onboarding/auth flow exists to get a stressed or time-pressed person into the app in under a minute — it is not the place to introduce new visual ideas. This spine inherits the product's established light theme wholesale (tokens pulled directly from `tailwind.config.ts` / `src/index.css`) rather than proposing anything new. The posture is calm competence: rounded, soft-shadowed surfaces, one confident brand blue, generous tap targets. Nothing here should read as playful or provisional — a user entering a one-time code wants certainty, not delight.

Waiting is held to the same standard. The loading system is honesty-first — never stuck, never guessing — ranked ahead of perceived speed and ahead of visual craft. Every spinner in this flow is bound to a real in-flight request: it appears the moment the request leaves, a "still working" beat names the wait if it passes three seconds, and an inline error with Retry takes over if the request aborts at fifteen. Nothing decorative, nothing delayed for effect, no loader that implies progress the network hasn't made (the full ladder lives in EXPERIENCE.md State Patterns).

## Colors

- **Brand Blue (`#1E4BB8`)** is the single chromatic anchor — the active digit-box border, the primary button, the step-dots' active state, inline links (`Change`, `Resend code`). It never appears decoratively; every instance of brand blue is either an active state or an actionable control.
- **Ink / Ink Soft / Ink Faint** form the text hierarchy — Ink for headings and digits, Ink Soft for supporting copy ("Sent to…", countdown text, the ~3s "still working" beat), Ink Faint for placeholder/disabled states.
- **Panel (`#FFFFFF`) on Surface (`#F5F6F8`)** gives every card and input a one-step lift off the page without needing a heavy shadow.
- **Notice Blue (`#EDF2FC`)** is reserved for the single contextual banner slot (e.g. "this number already has an account") — a tint of brand blue at low saturation, never used for anything else, so it doesn't compete with the brand-blue CTA below it.
- **Danger (`#DC2626`)** is text-only for inline error messages — under the digit boxes and beside any async action that fails (timeout, network) — no background fill, no icon. Keeps the error register calm rather than alarming.

Load-bearing contrast for the loading system: white on Brand Blue ≈ 7.6:1, Ink Soft on Panel ≈ 6.2:1, Danger on Panel ≈ 4.8:1 — all clear WCAG AA (4.5:1) for normal text.

## Typography

`Outfit` (`font-display`) carries the H1 ("Enter the 6-digit code") and the digits inside the OTP boxes — it's the only place in this flow where large, confident display type appears. Everything else — supporting copy, button labels, link text — is `Plus Jakarta Sans`, the product's body face.

`h1-auth` (28px / 32px line-height / -0.0286em tracking, weight 600) is the fixed size for this screen's heading — do not scale it per-breakpoint; the card itself scales instead (see Layout & Spacing).

Waiting-state copy stays in the body face: the in-flight label keeps the primary button's own 16px bold type, while the "still working" beat and inline errors are 14px body in Ink Soft / Danger. Display type never appears inside a loading state.

## Layout & Spacing

Horizontal screen padding is `{spacing.screen-x}` (20px) on mobile, stepping to `{spacing.screen-x-md}` (32px) at the `md` breakpoint where the screen becomes a floating card (`FlowScreenShell` — see EXPERIENCE.md's Foundation and Responsive & Platform sections for the full breakpoint behavior). Vertical rhythm between major blocks (heading → phone line → notice → digit row → secondary actions → primary CTA) uses `{spacing.stack-md}`–`{spacing.stack-lg}` (24–32px); tightly related elements (a label and its control) use `{spacing.stack-sm}` (8px).

The primary CTA is always pinned to the bottom of the screen (`mt-auto`), not inline with the rest of the content — on a short screen it should never require scrolling to reach.

## Elevation & Depth

Two levels only: the ambient card shadow (`shadow-card`, soft and close) that lifts the screen itself off the surrounding page at `md`+, and no shadow at all at mobile width where the screen is full-bleed. Individual controls (digit boxes, buttons, the header nav circle) use border + fill, never their own shadow — shadow is reserved for the one "this is a surface above the page" signal, not sprinkled per-component.

## Shapes

`{rounded.card}` (20px) on every input-like surface: digit boxes, the notice banner. `{rounded.pill}` (999px) on every tappable control that isn't a full-width primary action in a card context: the header nav circle, the step dots, the secondary "Send code by WhatsApp instead" pill, and the primary button itself (full-width pill, not a rounded rectangle). This is deliberate — pills read as "tap me"; rounded-card rectangles read as "contain information."

## Components

- **Header nav** — a 44px pill circle for Back only (`ChevronLeft`, navigates to the previous step). No forward/skip control belongs in this component on a verification gate — see EXPERIENCE.md Component Patterns.
- **Step dots** — replaces the header's second slot. Each completed/current step is a 24px-wide brand-blue pill; upcoming steps are 12px `panel-2` pills. Communicates position in the phone → code → details sequence.
- **OTP digit box** — six 56px square cards in a row (`gap-2`), `{rounded.card}`, white fill, `{colors.line}` border idle, 2px `{colors.brand}` border on the box currently receiving input or the final box once complete. Digits render in `{typography.display}`.
- **Notice banner** — `{colors.notice-bg}` fill, `{rounded.card}`, body-size text in `{colors.ink}`, no icon. Appears only when the flow has something contextual to say (e.g. redirected from signup to login because the number already exists).
- **Async primary button** — full-width pill, `{colors.brand}` fill, white bold label, 56px tall (`{components.button-primary}`). Always the single highest-weight element on screen; disabled state drops to `{components.button-primary.disabled-opacity}` (40%) rather than changing color. In flight it holds its position and swaps the label for a `{components.spinner.size}` spinner plus the step's progressive label ("Checking…", "Verifying…", "Creating account…") at `{components.button-primary.inflight-gap}` apart — `{components.button-primary.inflight-label-color}` label on the same brand fill, no color or shape change — and stays `disabled` until the triggering request resolves.
- **Spinner** — `{components.spinner.size}` (16px) inside the primary button, `{components.spinner.size-sm}` (14px) for standalone spins (Resend link, "Use my location"); `{components.spinner.color}` on light surfaces, `{components.spinner.color-on-brand}` on the brand button, `{components.spinner.stroke-width}` stroke, continuous rotation. Icon may stay `aria-hidden` — its container is the live region (see EXPERIENCE.md Accessibility Floor).
- **Status region** — the text-only live region directly above the pinned primary button, in the slot the inline error occupies today (`{components.status-region}`). Carries the sr-only in-flight announcement; at `{components.status-region.beat-delay}` (3s) it adds the visible "Still working…" beat in `{components.status-region.text}` at `{components.status-region.text-size}`; on failure it shows the inline error + Retry. No fill, no icon, no shadow.
- **Inline error + Retry** — `{components.inline-error.text}` at `{components.inline-error.text-size}`, `{components.inline-error.gap}` above the action, paired with a Retry link in `{components.inline-error.retry-text}` at `{components.inline-error.retry-font-weight}` weight that re-fires the failed request. Text-only per Colors — no red fill, no icon, no toast.
- **Secondary action pill** (e.g. "Send code by WhatsApp instead") — `{colors.panel-2}` fill, `{colors.ink}` text, pill-shaped, visually one clear step below the primary button — never brand-blue, never the same visual weight as Verify.

## Do's and Don'ts

| Do | Don't |
|---|---|
| One brand-blue CTA per screen (the primary action) | Give a secondary action (WhatsApp, Resend) brand-blue fill — it competes with Verify |
| Use step dots to show position in a multi-step flow | Introduce a second chromatic accent color anywhere in this flow |
| Keep error text inline, text-only, `{colors.danger}` | Add a red background fill or icon to error states |
| Reserve Notice Blue for the one contextual banner slot | Reuse Notice Blue as a generic card background elsewhere in the flow |
| Pin the primary CTA to the bottom of the screen | Require scrolling to reach Verify on a standard mobile viewport |
| Disable the async primary button for the entire flight (40% opacity + real `disabled`) | Re-enable or tap it again before the triggering request resolves |
| Bind every spinner to a real in-flight request; name the wait at ~3s with the "still working" beat | Drive a loader with `setTimeout` (the Home/Bookings/Wallet pattern) or show one when nothing is in flight |
| Keep timeout/failure as danger text + Retry above the action | Wrap a failure in a toast, modal, or red-filled banner |
| Use the honesty ladder (spinner → beat → error + Retry) in this flow | Default to a skeleton screen here — honesty beats perceived speed |
