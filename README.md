# Urgent Help — Web Prototype

Frontend prototype of the Urgent Help customer app, built in React against
the "Urgent Help" canvas of the Figma design file (fileKey
`i4pipHNVS1GclySydJFCDi`, onboarding concept C / immersive). This replaces
the earlier Next.js full-stack implementation that used to live in this
repo (see "History" below) — there is currently **no backend**: every
screen renders from local mock data in `src/mocks/` and `src/data/`.

---

## Stack

- Vite + React 18 + TypeScript
- React Router (`src/router.tsx`) for the screen flow
- Tailwind CSS, design tokens in `tailwind.config.ts`
- Framer Motion for transitions, Swiper for the onboarding carousel
- Lucide for icons

## Running it

```bash
npm install
npm run dev        # starts the Vite dev server
npm run typecheck  # tsc --noEmit
npm run build       # production build
```

## What's built

Every customer-app frame in the Figma file's "Customer app" section (C00
through C30, plus the B1–B3 onboarding slides and the returning-user login)
now has a matching screen. All of it is mocked (no auth, no API calls, no
persistence beyond in-memory React context) but fully click-through:

**1 · Get started**
Splash → Onboarding (B1–B3 carousel) → Phone → Verify code → Your name →
Your address, or Onboarding → "I already have an account" → Welcome back
(returning-user login) → Verify code.

**2 · Book a service** (`src/screens/request/`)
Home (dashboard) → Job details → When & where → Fair price → Finding
helpers → Offers → Helper profile → Review & pay → Booking confirmed →
Tracking → Job in progress → Job done → Rate helper.

**3 · Your account** (`src/screens/account/`, via the bottom nav / sidebar)
Bookings (upcoming/past) → Chat with helper → Wallet → Account → Notifications.

**4 · Cash, and when things go wrong** (`src/screens/request/`)
Pay with cash → Confirm cash paid, No helpers available, Payment didn't go
through, Cancel booking, Report a problem, and Safety — reached from the
natural spots in the flow above (e.g. "Pay cash instead" on Review & pay,
"Report an issue" on Job in progress, the safety icon on Tracking / Job in
progress, "Cancel booking" from Tracking / Bookings).

Booking state (selected helper, date/time, job details, payment method)
flows through `BookingRequestContext`; auth/profile fields (name, phone,
address) flow through `AuthSetupContext`. Both are in-memory only — a
refresh resets them.

## Responsive behavior

The Figma file only designs a 390px mobile frame for every screen, so the
desktop/tablet treatment is a net-new addition on top of it, not something
pulled from Figma:

- **Mobile (< 768px):** full-bleed, matches the Figma frame exactly.
- **Tablet (768–1023px):** centered "floating phone" card.
- **Desktop (≥ 1024px):** two-pane layout — a persistent brand panel on the
  left, screen content in a readable column on the right with its own
  scroll (`src/components/shell/FlowScreenShell.tsx`).

`Home` and the rest of the dashboard-style screens use `AppShell.tsx`
instead — a left sidebar on desktop, a bottom pill nav on mobile.

**Helper app** (`src/screens/helper/`, under `/helper/*`)
Splash → Onboarding (B1–B3) → Phone → Verify code → Your services → Area
and hours → Verify identity → Selfie → Payout account → Under review →
Helper home → Job request → Counter-offer → Offer sent → You got the job /
Not chosen this time → Navigate → Enter start code → Job in progress → Job
done → Cash received → Earnings → Withdraw → Jobs → Messages → Chat →
Profile. Reachable from the customer Account screen's "Become a helper"
row; `HelperJobContext` (wrapping `/helper/*`) carries online status,
services, area/hours, payout details, counter-offer amount and payment
method.

## Known gaps

- No admin panel in this prototype (the old Next.js app had one — see
  History).
- No backend: pricing, matching, payments, and messaging are all static
  mock data, not live logic.
- The onboarding carousel's floating assistant ("A") bubble seen in some
  Figma frames isn't implemented yet — the designer has pending edits to
  that element.

## History

This repo previously held a production Next.js implementation (Supabase
Postgres + RLS, real AI matching/pricing with fallbacks, Paystack/
Flutterwave payments, an admin panel, atomic wallet operations, etc.). That
implementation was removed in favor of this Figma-accurate frontend
prototype; it's still recoverable from git history prior to the prototype's
introduction if it's ever needed as a reference.
