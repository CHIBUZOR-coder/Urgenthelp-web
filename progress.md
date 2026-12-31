# UrgentHelp Web — Progress

Last updated: 2026-12-31 (session 9)
Backend Swagger: https://34.255.6.62.sslip.io/docs (OpenAPI: https://34.255.6.62.sslip.io/openapi.json)

## 1. What this project is

A React + TypeScript + Vite SPA (Tailwind, `react-router-dom`) implementing the UrgentHelp
customer + helper app as a Figma-accurate prototype. ~100 screens exist under `src/screens`
(auth, customer request flow, account, helper flow). State is split across several React
Contexts (`AuthContext`, `AuthSetupContext`, `BookingRequestContext`, `HelperJobContext`).

## 2. Backend integration status

All HTTP calls go through `src/lib/api.ts` (single `request()` wrapper: timeout, error
normalization into `ApiError`, auth header injection, console logging of each call).

### Wired to the real backend (consumed and used in live screens)

**Auth** — `src/context/AuthContext.tsx` + `src/screens/auth/*`, `src/screens/helper/Helper{Phone,Name,VerifyCode}.tsx`
- `POST /api/v1/auth/phone/check` — used on `Phone.tsx` / `HelperPhone.tsx` to branch new vs returning user
- `POST /api/v1/auth/otp/send`, `POST /api/v1/auth/otp/verify` — `VerifyCode.tsx` / `HelperVerifyCode.tsx`
- `POST /api/v1/auth/register` — signup (`YourName.tsx` / `HelperName.tsx` flow)
- `POST /api/v1/auth/login` — `ReturningUser.tsx`
- `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` — token lifecycle in `AuthContext`
- `POST /api/v1/auth/password/forgot`, `POST /api/v1/auth/password/reset` — `ForgotPassword.tsx`

**Users** — `AuthContext.tsx`, `screens/account/*`, `screens/helper/HelperVerifyIdentity.tsx`
- `GET /api/v1/users/me` — profile is now fetched from the API and is the source of truth (`AuthContext` refetches whenever the access token changes)
- `PUT /api/v1/users/me` — `PersonalInfo.tsx` edits; also now used by `YourAddress.tsx`
  (customer onboarding) and `HelperAreaHours.tsx` (helper onboarding, saves the work-area
  text as `address`) — see "2026-11-23 session" below
- `POST /api/v1/users/me/photo` — `EditableAvatar.tsx` upload; also now used by
  `HelperSelfie.tsx` (helper onboarding selfie step)
- `POST /api/v1/users/me/email`, `POST /api/v1/users/me/email/verify` — `VerifyEmail.tsx`
- `POST /api/v1/users/verify-identity` — `HelperVerifyIdentity.tsx`

**Categories** — `src/screens/helper/HelperServices.tsx`

- `GET /api/v1/categories` — helper onboarding "What do you offer?" step now fetches real
  categories instead of a hardcoded 5-item list.

**Helpers** — `src/screens/helper/HelperServices.tsx`, `HelperAreaHours.tsx`

- `PUT /api/v1/helpers/me` — helper onboarding now persists `category_ids` (from the
  Services step) and `service_radius_km` + `availability_schedule` (from the Area & Hours
  step).
- `GET /api/v1/helpers/me` — not yet consumed (see below).

That's everything currently implemented in `api.ts` — 18 of the ~24 real (non-placeholder)
backend endpoints.

### 2026-11-23 session — helper onboarding wiring

Previously, nothing in the helper onboarding flow (`/helper/services` → `/helper/area-hours`
→ `/helper/verify-identity` → `/helper/selfie`) persisted anything beyond phone/OTP/register.
Fixed in this session:

- `HelperJobContext.tsx` — `services: string[]` (hardcoded labels) replaced with
  `categories: Category[]` (real category objects w/ backend UUIDs); `toggleService` renamed
  `toggleCategory`.
- `HelperServices.tsx` — fetches `GET /api/v1/categories` on mount; "Continue" saves the
  selection via `PUT /api/v1/helpers/me { category_ids }`.
- `HelperAreaHours.tsx` — "Continue" saves `service_radius_km` + a generated
  `availability_schedule` (defaults every selected day to 08:00–18:00 — the UI only has
  day toggles, no per-day time picker yet) via `PUT /api/v1/helpers/me`, **and** saves the
  "Where do you work?" text as the user's `address` via `PUT /api/v1/users/me` (confirmed
  from the schema that address/lat/lng live on the User record, not the helper profile —
  `helpers/me` only owns `nearest_landmark`, `address_type`, `bio`, `service_radius_km`,
  `is_available`, `availability_schedule`, `certifications`, `category_ids`).
- `YourAddress.tsx` (customer onboarding) — "Save address" now calls
  `updateProfile({ address, latitude, longitude })`; "Use my location" captures real
  `navigator.geolocation` coordinates instead of just toggling a spinner.
- `HelperSelfie.tsx` — removed the fake 900ms "Checking…" timeout; now actually calls
  `uploadProfilePhoto()` and only advances on a real success response.
- `api.ts` additions: `Category`, `HelperProfile`, `UpdateHelperProfilePayload` types +
  `getCategories()`, `getHelperMe()`, `updateHelperMe()`.
- Deliberately left alone: `HelperPayout.tsx` (no backend endpoint exists — Wallet/Payments
  are still placeholder routers) and `HelperUnderReview.tsx` (still a timed fake; wiring it
  to real status would mean polling `helpers/me`/`users/me`, treated as a separate task).
- Verified: `tsc --noEmit` clean, `vite build` clean. Not yet verified: a live click-through
  of the helper onboarding flow against the real backend (see Manual API test log below —
  testing so far has covered the customer flow, not helper).

### Backend has the endpoint, but the frontend still uses mock data (not wired yet)

- `GET /api/v1/helpers/me` — no screen reads a helper's own full profile back (e.g. to
  pre-fill onboarding fields on return, or to drive `HelperUnderReview.tsx`'s real status).
- `GET /api/v1/helpers/nearby` — customer "finding helpers" / offers flow
  (`FindingHelpers.tsx`, `Offers.tsx`, `HelperProfile.tsx`) is driven entirely by
  `src/mocks/helperOffers.ts` / `helperProfile.ts`.
- `GET /api/v1/notifications/preferences`, `PUT /api/v1/notifications/preferences` — no
  settings screen consumes this yet (the existing `Notifications.tsx` is a notification
  *feed*, backed by `src/mocks/notifications.ts`; there's no feed endpoint on the backend,
  so that screen is a separate concern from this preferences endpoint).
- `GET /api/v1/categories` for the **customer** catalog pickers (Home, Job details) — these
  still read the hardcoded `src/data/catalog.ts`. (The helper-onboarding "Services" screen
  above now uses the real endpoint; the customer-facing catalog does not yet.)

### Backend not ready yet (declared but placeholder-only in the swagger doc)

These tags exist in the OpenAPI doc but only expose a stub `GET /…/` with no real behavior,
so nothing to consume yet — all current screens in these areas are intentionally mock-driven:
- **Bookings** (`GET /api/v1/bookings/`) → everything in `src/screens/request/*` (WhenAndWhere,
  FairPrice, Offers, Tracking, JobInProgress, JobDone, ReviewAndPay, RateHelper, CancelBooking…)
  and `src/screens/account/Bookings.tsx` runs on `src/mocks/booking.ts` / `bookings.ts`.
- **Payments** (`GET /api/v1/payments/`) → `PayWithCash.tsx`, `PaymentFailed.tsx`,
  `ConfirmCashPaid.tsx`, `ReviewAndPay.tsx` are mock/local only.
- **Wallet** (`GET /api/v1/wallet/`) → `Wallet.tsx`, `HelperEarnings.tsx`, `HelperWithdraw.tsx`,
  `HelperPayout.tsx` use `src/mocks/wallet.ts` / `helperEarnings.ts`.
- **Messaging** (`GET /api/v1/messages/`) → `Chat.tsx`, `HelperChat.tsx`, `HelperMessages.tsx`
  use `src/mocks/chat.ts` / `helperMessages.ts`.
- **Reviews** (`GET /api/v1/reviews/`) → `RateHelper.tsx` is local-only.
- **Admin** (`GET /api/v1/admin/`) → nothing built client-side (no admin UI exists in this repo).

### Loose end worth confirming with backend

`auth/email/send` and `auth/email/verify` exist in the Auth tag of the swagger doc, separate
from `users/me/email` and `users/me/email/verify` (Users tag), which are the ones already
wired. Unclear whether the `auth/*` pair is a pre-login email-verification flow (e.g. for
signup) that the frontend hasn't needed yet, or a duplicate/legacy path. Worth a quick check
with the backend dev before building anything against it.

## 3. Manual API test log (against the live backend, this session)

We're walking through every consumed endpoint by hand in dependency order: user tests a
step in the browser (http://localhost:5173, dev server via `npm run dev`), reports the
result, errors get fixed or flagged for the backend dev. Console logs every call as
`[UrgentHelp API] → / ←` (method, path, status, body) via `src/lib/api.ts`'s `request()`.

Confirmed working so far (customer flow only — helper flow not yet manually tested):

1. ✅ `POST /api/v1/auth/phone/check` — `Phone.tsx`
2. ✅ `POST /api/v1/auth/register` — `YourName.tsx`
3. ✅ `POST /api/v1/auth/otp/send` — fired on landing on `VerifyCode.tsx`
4. ✅ `POST /api/v1/auth/otp/verify` — `VerifyCode.tsx`, sets tokens
5. ✅ `GET /api/v1/users/me` — auto-fetched by `AuthContext` right after tokens are set

Not yet tested: `PUT /api/v1/users/me` (next up — the `YourAddress.tsx` save-address step),
`POST /api/v1/users/me/photo`, `POST /api/v1/users/verify-identity`, `GET
/api/v1/categories`, `PUT /api/v1/helpers/me`, `POST /api/v1/auth/login`, `POST
/api/v1/auth/refresh`/`logout`, `POST /api/v1/auth/password/forgot`/`reset`, `POST
/api/v1/users/me/email`/`email/verify`. The full helper onboarding path (phone → name →
verify → services → area-hours → verify-identity → selfie) built in the 2026-11-23 session
above has had no live click-through yet — flagged above as a known gap.

## 4. UX spine ready for implementation — Profile & Personal Info

Sally (`bmad-agent-ux-designer` → `bmad-ux`) finished a design pass on the profile screens
(triggered by the same gaps logged above: hardcoded helper stats, stale-name priority,
missing helper address row). Spines are `status: final` at
`_bmad-output/planning-artifacts/ux-designs/ux-Urgenthelp-web-2026-11-23/` (`DESIGN.md`,
`EXPERIENCE.md`, mock at `mockups/key-helper-profile.html`). Scope: `Account.tsx`,
`PersonalInfo.tsx`, `HelperProfilePage.tsx`, `HelperPersonalInfo.tsx`.

What the spec calls for, concretely:
- **Verification strip** (new) — 3 chips (Phone/Email/ID) on the helper hub, 2 (Phone/Email)
  on the customer hub, each a direct read of `is_phone_verified`/`email_verified_at`/
  `is_id_verified` — replaces the current unconditional `BadgeCheck` next to every name.
- **Real helper stats** (new consumption of `GET /api/v1/helpers/me`, unused anywhere today)
  — Rating (`avg_rating`), Jobs done (`completed_jobs_count`), **Trust score**
  (`trust_score`) replacing the fabricated "98% on time". `trust_score`'s scale is
  undocumented in the OpenAPI schema — spec renders it as a bare labelled number pending
  backend confirmation, not a meter/percentage.
- **Services summary** (new) — read-only chips of `HelperProfile.categories` on the helper
  hub, tapping through to the existing `/helper/services` to edit.
- **`Account.tsx` name-source fix** — `profile.full_name` must win over local
  `AuthSetupContext` values, not the reverse.
- **`HelperPersonalInfo.tsx` additions** — Address row (currently missing entirely, same
  `updateProfile({ address })` write path customer `PersonalInfo.tsx` already uses) and a
  Bio row (`HelperProfile.bio`, no write path exists yet either).
- Formalizes `success`/`warning` as the verification-state colors — both already exist in
  `tailwind.config.ts` (`#16A34A`/`#F59E0B`) but `HelperVerifyIdentity.tsx`/`Account.tsx`
  currently bypass them with raw `emerald-*`/`amber-*` Tailwind classes; flagged a contrast
  fix needed on the warning chip before ship (`#F59E0B` on `#FFF8EB` ≈ 2.9:1, below AA).
- Explicitly out of scope: `nearest_landmark`, `certifications`, `availability_schedule`
  editors (no screen edits these anywhere, onboarding included — flagged `[NOTE FOR UX]` for
  a future pass, not built here).

**Status:** design complete, not yet implemented. Next: hand to `bmad-agent-dev` (Amelia) /
`bmad-build`, or implement directly. Resume the manual API test log above (section 3)
independently — it doesn't depend on this.

## 4b. Onboarding navigation bugs fixed + resume-tracking added (2026-11-23, same day)

Found while the user manually tested a fresh (localStorage-cleared) helper signup:
clicking "I already applied" didn't log them in — it dropped them into the signup
name/email/password form instead. Root cause was three separate bugs plus a missing
feature, all fixed:

- **`HelperOnboarding.tsx`** — "I already applied" was wired to `/helper/phone` (signup
  entry) instead of `/welcome-back` (login) — the customer-side equivalent button was
  already correct, this one just had the wrong destination.
- **`HelperPhone.tsx`** — never called `checkPhone` at all; every number was treated as
  new. Now checks, and on `is_registered` routes to `/welcome-back` with a notice (same
  pattern `HelperName.tsx`/`YourName.tsx` already use for the `AUTH_PHONE_TAKEN` register
  error).
- **`Phone.tsx`** (customer) — did call `checkPhone`, but on `is_registered` just showed a
  dead-end inline error with no way forward. Now redirects to `/welcome-back` the same way.
- **`ReturningUser.tsx`** — resolved post-login role by guessing from locally-remembered
  `lastKnownRole`, which is empty right after a storage clear — a helper logging in fresh
  would silently land on `/home` (customer) instead of `/helper/home`, with nothing to
  correct it later. Now calls `GET /api/v1/users/me` right after `login()` and routes off
  the real `role` field instead of guessing.
- **New: pre-verification onboarding resume.** `AuthSetupContext` now persists
  `{ role, phone, step }` to `localStorage` (`urgenthelp.onboardingProgress`, 24h expiry)
  whenever a user is on `/phone` → `/name` → `/verify` (or the helper twins) without tokens
  yet. `Splash.tsx` checks this before falling back to `/choose-role`, so closing the tab
  mid-signup resumes to the right screen instead of losing all progress and defaulting to
  "new user." Cleared the moment OTP verification succeeds, since `AuthContext`'s own
  persisted tokens/`lastKnownPhone` take over as the source of truth from that point.
  Scope note (deliberate, user-confirmed): this only covers the **pre-verification** half.
  A related gap was found but explicitly deferred — once a helper is authenticated,
  `Splash.tsx` always routes straight to `/helper/home` with no check on whether they
  actually finished services/area-hours/ID-verify/selfie/payout, so a helper who abandons
  onboarding *after* verifying still skips straight to the home screen on return. Fixing
  that properly means checking real `GET /helpers/me` completeness on load — bigger scope,
  deferred to whenever helper-profile completeness is tackled next (ties into section 4's
  UX spine, which already makes `GET /helpers/me` a first-class fetch).
  Known limitation: resuming to `/name` doesn't restore the typed first/last name, email,
  or password — only `phone`, `role`, and which screen to land on are persisted. Typed form
  values were intentionally left out of scope to keep this change small.

Verified: `tsc --noEmit` clean, `vite build` clean. Not yet manually re-tested against the
live backend — the original repro (clear storage → helper "I already applied") is the next
thing to re-try.

## 5b. Bookings API went live — helper-side lifecycle wired (2026-11-23, session 3)

The backend filled in the entire **Bookings** module (previously a placeholder) plus a new
`GET /helpers/me/bookings` and fully-real Notifications preferences. 32 real endpoints now
vs. 18 before. Full lifecycle: `POST /bookings` (create + price range) → `POST
/bookings/{id}/match` (AI matching) → accept/decline → en-route → start → complete/cancel.

**Scope decision (user-confirmed):** helper side first, customer side (booking creation,
matching UI) is a separate later pass — `Offers.tsx`/`JobDetails.tsx`/etc. are **still
mock-driven**, not touched this round.

**Real model is simpler than the mocked UI assumed** — three concrete mismatches found:
- No per-helper price negotiation anywhere in the schema. Price is one range
  (min/recommended/max) set once at booking creation; helpers accept/decline at that price,
  they don't counter it.
- No arrival-code verification. `POST .../start` takes no body at all —
  `HelperStartCode.tsx`'s 4-digit code was explicitly a local demo fiction
  (`DEMO_MASTER_CODE`), not backed by anything server-side.
- `BookingResponse` has no customer name/avatar/distance fields — only `category_name`,
  `address`, price fields, status. Helper-facing screens can't show "who" until/unless the
  backend adds that.

**User's calls on the mismatches:**
- Counter-offer: implement what's real (accept/decline); **leave the "Send a counter-offer"
  button in place** pointing at the existing local-only `HelperCounterOffer.tsx` →
  `HelperOfferSent.tsx` sub-flow — it has no effect on the real booking, kept as-is since the
  backend may add price negotiation later.
- Start code: **dropped entirely** from the real path. `HelperNavigate.tsx`'s "I've arrived"
  now calls `POST .../start` directly; `HelperStartCode.tsx` itself is untouched but
  unreachable from the real flow.
- Testing: **held off** — no real booking exists yet to test accept/decline/en-route/
  start/complete against (customer side doesn't create any), and the user chose to wait for
  the backend/customer-side rather than have a throwaway test booking created via curl.
  **None of this has been click-tested against the live API yet.**

**What changed:**
- `api.ts` — added `BookingStatus`, `BookingOfferSummary`, `BookingResponse`,
  `PaginatedBookingsResponse`, `GetBookingsParams` types + `getHelperBookings`, `getBooking`,
  `acceptBooking`, `declineBooking`, `markBookingEnRoute`, `startBooking`, `completeBooking`.
  Customer-side functions (`createBooking`, `matchBooking`, `selectHelper`, customer
  `getBookings`, `cancelBooking`) intentionally **not** added yet — next pass.
- `router.tsx` — `job-request`, `job-won`, `navigate`, `job-in-progress`, `job-done` now take
  a `:bookingId` param (with bookingId-less fallback routes kept for the orphaned
  counter-offer sub-flow, so that still-reachable dead-end doesn't 404).
- `HelperHome.tsx` — "New job nearby" card now fetches real `matched`-status bookings
  (`GET /helpers/me/bookings?status=matched`) instead of a hardcoded mock; shows category +
  address + recommended price (no customer name/avatar — not in the schema); hides itself
  entirely when there's no pending offer rather than showing fake data.
- `HelperJobs.tsx` — Upcoming/History tabs now read real bookings, bucketed client-side by
  status (the endpoint's `status` filter is single-value, not a list, so can't fetch "any of
  these 3 statuses" in one call).
- `HelperJobRequest.tsx` — fetches the real booking by route param; Accept/Decline call the
  real endpoints. `[ASSUMPTION]` unconfirmed: assumes `booking.helper_id` is the helper's
  **user id** (matching `customer_id`'s convention), used to detect whether this helper's
  accept actually won (offers are first-accepted-wins per the `pending/accepted/declined/
  superseded/expired` offer-status enum) vs. lost to a faster candidate.
- `HelperJobWon.tsx` → `HelperNavigate.tsx` (fires `en-route` on mount) → `HelperJobInProgress.tsx`
  ("Mark job as done" calls `complete`) → `HelperJobDone.tsx` (wrap-up only — `complete`
  already fired in the previous screen; no second API call, no fake submit delay). All now
  fetch/display the real booking via route param instead of the `CURRENT_JOB`/`JOB_HISTORY`
  mocks in `src/mocks/helperJobs.ts` (mocks file itself left in place, just unused by these
  screens now).
- Dropped the fake task-checklist gate on `HelperJobInProgress.tsx` (5 hardcoded cleaning
  tasks with no backend representation, previously blocking the real "mark done" action
  behind fake checkboxes) — same "skip what the backend doesn't have" call as start-code.

Verified: `tsc --noEmit` clean, `vite build` clean. **Not manually tested** — per the user's
choice above, this waits for a real booking to exist.

## 5c. Customer-side booking flow wired (2026-11-23, session 3, continued)

Customer half of the same Bookings feature, under an explicit **"don't change the UI"**
constraint — every screen below keeps its existing layout/components; only data sources and
submit handlers changed. `tsc --noEmit` and `vite build` both clean. **Not manually
tested** — same reason as the helper side: nothing has clicked through this live yet.

- `api.ts` — added customer-side types/functions: `PriceRange`, `CreateBookingRequest`,
  `CreateBookingResponse`, `MatchCandidateSchema`, `MatchBookingResponse` + `createBooking`,
  `getCustomerBookings`, `matchBooking`, `selectHelper`, `cancelBooking`.
- `src/lib/candidates.ts` (new) — `toMatchCandidate()` maps the real `MatchCandidateSchema`
  onto the app's existing local `MatchCandidate` type so `OfferCard`/`HelperProfile` needed no
  structural changes. Honest placeholders for fields the backend doesn't return:
  `eta_minutes` (derived from `distance_km`, ~3 min/km), `years_experience` (0 — not actually
  rendered anywhere), `price_quote` (the booking's one shared `recommended_price` — **every
  candidate shows the identical price**, since there's no per-helper pricing in the schema).
- `BookingRequestContext.tsx` — added `bookingId`, `priceRange`, `candidates` + setters.
- `WhenAndWhere.tsx` — "See fair price" now really creates the booking
  (`POST /api/v1/bookings`): category is hardcoded to "Cleaning" (every `Home.tsx` service
  tile links into this same permanently-cleaning-flavored screen, so that's the only category
  the fixed UI actually describes); address/lat/lng come from `profile.address` (swapped into
  the existing static text slot); the rich JobDetails picker (clean type/bedrooms/bathrooms/
  extras) gets folded into the `notes` field, since `CreateBookingRequest` has no structured
  fields for any of it; `urgency` ← asap/schedule toggle; `duration_hours` ← a fixed per-clean-
  type estimate (no UI control for this exists).
- `FairPrice.tsx` — real min/recommended/max from context instead of hardcoded ₦18k–24k; the
  meter bar's outer-bound labels scale proportionally rather than showing fixed ₦14k/₦28k.
- `FindingHelpers.tsx` — replaced the fixed 2.6s fake timer with a real
  `POST /bookings/{id}/match` (manual mode) call; navigates to `/request/no-helpers` on empty
  candidates or failure instead of always proceeding to Offers. "Cancel request" now actually
  calls `cancelBooking`.
- `Offers.tsx` / `HelperProfile.tsx` — render real `candidates` from context instead of the
  `HELPER_OFFERS`/`findHelperProfile` mocks; "Choose"/"Send counter-offer"-equivalent now calls
  `POST /bookings/{id}/select-helper` for real. `HelperProfile.tsx` needed more structural
  simplification than the others, flagged explicitly since it goes beyond a pure data swap:
  dropped the bio paragraph, the Reviews section, and the 4-item "verification checks" list
  (no backend data for any of them), and the stat grid shrank from 3 columns to 2 (rating,
  jobs done — dropped "on time %", same field-absence as the earlier helper-profile UX work).
  The fake "offers held for 9:52" countdown text was also dropped (not backed by a real timer).
- `ReviewAndPay.tsx` / `BookingConfirmed.tsx` — real address swapped into the existing slots;
  `BookingConfirmed.tsx`'s "you'll get a 4-digit start code" copy was flatly wrong once we
  dropped that fake feature from the helper side, so it's now "will message you once they're
  on the way" instead.
- Deliberately **not wired**: actual payment (`ReviewAndPay.tsx`'s "Pay" button stays mocked —
  Payments is still a backend stub), and `JobDetails.tsx` itself needed no changes (it already
  just writes into shared context; the category/notes logic lives in `WhenAndWhere.tsx`).

**Known limitation worth flagging to the backend dev:** every "Cleaning" booking ever created
through this UI uses the same category regardless of which Home.tsx tile was tapped — a real
category picker is the eventual fix, deferred since it would mean adding a new screen.

- `Bookings.tsx` (account booking history) — same treatment as `HelperJobs.tsx`: wired to
  `getCustomerBookings`, bucketed client-side into Upcoming/Past (no multi-status filter on
  the endpoint). No helper avatar/name shown (not on `BookingResponse`) — shows category,
  address, and date instead.

## 5d. Backend gap flagged, not built — scheduled-time conflict tags

User asked for an "already booked" tag on `WhenAndWhere.tsx`'s time-of-day list, so customers
can see which slots are taken (their own bookings, at minimum) before picking one. Checked the
schema: **there is no structured date/time field anywhere in the Bookings API** —
`CreateBookingRequest`/`BookingResponse` only have `created_at`/`updated_at` (record
timestamps) and `duration_hours`. The date/time a customer picks currently has nowhere real to
go (it's folded into free-text `notes`, per 5c above), so there's no queryable data to check
slots against — building this now would mean faking it, which was rejected. Drafted a backend
ask (adding a `scheduled_at`-style field to both the request and response, and ideally
filterable on `GET /bookings`) and handed it to the user to pass along. **Not built.** Revisit
once that field exists.

## 6. Known rough edges in the current integration

- `AuthContext` silently swallows a failed `getMe()` refetch and keeps showing cached
  display values — fine for resilience, but means a stale/broken profile can go unnoticed.
- `generatePassword()` in `api.ts` auto-generates a password client-side during signup
  (no password field in the signup UI) — confirm this matches the backend's intended auth
  model long-term rather than being a placeholder.

## 7. Session 4 (2026-12-10) — messaging, notifications, geo UX, admin panel, PWA, maps

Full re-audit of the live backend (66 endpoints total, re-verified twice this session —
nothing new added by the backend between checks). 60 consumed; the 6 not are all accounted
for: `POST /payments/webhook` (server-to-server only), `POST /messages/ws-ticket` (see
WebSocket finding below), `GET /reviews/` + `GET /wallet/` (literal `{"status":
"not_implemented"}` stubs, skipped per product call), `GET /health` (ops only), and
`POST /auth/email/send` + `POST /auth/email/verify` (a second, unauthenticated email-OTP pair
that reads like it was meant for registration-time dual verification — unused because
onboarding never requires email verification today, a product decision not a bug).

**New features wired:**

- **Messaging** (REST + polling, not WebSocket — see below): `src/screens/account/Messages.tsx`,
  `HelperMessages.tsx`, `Chat.tsx`, `HelperChat.tsx`, `src/components/messaging/
  ConversationThread.tsx`. Replaced the old `src/mocks/{chat,helperMessages}.ts` entirely.
- **Notifications**: real channel×event-type preference matrix
  (`GET/PUT /notifications/preferences`) replacing the old mock feed —
  `src/screens/account/Notifications.tsx`. There is no feed endpoint; this is settings, not
  an activity list.
- **Geo/location UX**: `src/components/location/LocationPicker.tsx` (GPS-first, curated
  landmark chips sorted by real proximity via `src/data/landmarks.ts`, LocationIQ-backed
  address autocomplete as fallback, live "N helpers nearby" hint via `GET /helpers/nearby`).
  Wired into `WhenAndWhere.tsx`, `YourAddress.tsx`, `HelperAreaHours.tsx`.
- **Admin panel**: `src/admin/` (separate `AdminAuthContext`, own layout/nav, lazy-loaded via
  `React.lazy()` so none of it ships in the default customer/helper bundle) — users,
  verifications, categories, booking stats.
- **PWA**: installable (manifest + icons generated from the in-app "UH" mark + service worker
  via `vite-plugin-pwa`), device-local notifications (`src/lib/notify.ts`) for new job
  offers/helper-en-route/job-complete (foreground/backgrounded tab only — not real push, see
  backend gap below), and an install nudge: auto-popup banner
  (`src/components/InstallAppBanner.tsx`) plus a permanent "Install app" row in both
  Account/Profile settings linking to `src/screens/InstallApp.tsx`.
- **Real booking map**: `src/components/map/BookingMap.tsx` (Leaflet + OpenStreetMap tiles,
  free, no API key) replaced the fully-fake CSS mockups in `Tracking.tsx` and
  `HelperNavigate.tsx` — shows the real destination pin plus a one-time GPS "you are here"
  pin and a dashed route line between them. **Not live-moving** — there's no backend endpoint
  for a helper's live position (see below), so this is deliberately static rather than
  fabricated.

**New real bugs found and fixed this session** (selected, non-exhaustive):

- `Splash.tsx` silently auto-resumed a stale (possibly days-old, wrong-role) signup attempt
  past `ChooseRole` entirely — root cause of several confusing "registered as X, got logged in
  as Y" reports. Removed; every fresh signup now starts at `ChooseRole` for real.
- `JobInProgress.tsx` was 100% mocked (fake checklist, fake stopwatch, auto-navigated to
  "done" after 3.5s regardless of real status) and had no payment entry point at all — fully
  rebuilt to poll real status and show "Pay now" once a job is actually in progress.
- `HelperJobRequest.tsx`: backend only enforces "helper busy" at the `en-route` transition, not
  `accept` — a helper could accept a job and only discover they were double-booked when trying
  to head out. Now checked proactively before Accept is even enabled.
- `FindingHelpers.tsx`: a zero-candidate match doesn't come back as 200+empty-array, it's an
  HTTP `BOOKING_NO_HELPERS_AVAILABLE` error — the retry-with-`include_busy=true` logic has to
  live in the `.catch()`, not by inspecting a successful response (verified live with a
  disposable helper/customer pair).
- `HelperAreaHours.tsx` sent an explicit `null` for `nearest_landmark` when left blank; the
  backend rejects that outright ("cannot be explicitly set to null") with a raw Pydantic
  error. Field is now properly required (label no longer lies and says "optional") with a
  friendly client-side check before submit.
- `FairPrice.tsx`'s price slider was pure decoration — hardcoded thumb position, no `onChange`,
  even its min/max labels were computed from the wrong numbers. Rebuilt as a real `<input
  type="range">` plus +/- stepper, bound to `BookingRequestContext.offeredPrice`, which now
  flows through to every candidate's displayed price on `Offers.tsx`/`HelperProfile.tsx` via
  `src/lib/candidates.ts`.
- Self-inflating "helpers nearby" count: `GET /helpers/nearby` is unauthenticated, so a helper
  checking their own coverage area on `HelperAreaHours.tsx` could count themselves. Fixed with
  an `excludeHelperId` prop on `LocationPicker`.

**Backend gaps found, specced, not built** (handed to the backend dev, one `.md` file each):

- `PUSH_NOTIFICATIONS_BACKEND_SPEC.md` — no push-subscription-registration endpoint exists;
  device notifications today only work while the app/tab is open.
- `LIVE_LOCATION_BACKEND_SPEC.md` — no endpoint for a helper to push live
  lat/lng against a booking; confirmed via live OpenAPI spec, not an assumption.
- `PRICE_NEGOTIATION_BACKEND_SPEC.md` — confirmed live (test booking taken through
  accept): `agreed_price` auto-copies `recommended_price` the instant a helper accepts, with
  zero input from either party. `CreateBookingRequest` rejects an unrecognized `offered_price`
  field outright (`422 extra_forbidden`, tested directly) — so neither "customer adjusts the
  price" nor "helper counters" can actually change what's charged until this ships. The
  frontend UI for both halves is built and ready (`FairPrice.tsx`'s slider,
  `HelperJobRequest.tsx`'s Accept/Counter/Decline three-way choice calling a `counterOffer()`
  API function) — it fails with a clear "not available yet" message today rather than a raw
  404, and needs no further frontend work once the backend ships the fields/endpoints described
  in the spec.
- **WebSocket confirmed still blocked at the infra level**, re-tested live this session with a
  fresh ticket against 6 candidate paths — all `403 Forbidden` on the upgrade handshake itself
  (not an auth issue). No SSE or long-polling endpoint exists either. REST + polling remains
  the only real-time mechanism available until someone fixes the reverse-proxy/Cloudflare
  config in front of the API.

**Known limitation, not a bug:** the booking map's second pin ("you are here") is a one-time
GPS read taken when the screen loads, not a continuous track — it will not move again even if
the device physically does, until `LIVE_LOCATION_BACKEND_SPEC.md` is implemented.

## 8. Session 4 continued (2026-12-14) — backend shipped 6 new endpoints

Re-audited the live backend: 72 endpoints now, up from 66. Six new ones, re-verified live with
real test accounts rather than taken on faith:

- `POST /bookings/{id}/counter-offer`, `POST /bookings/{id}/offers/{offer_id}/accept`,
  `POST /bookings/{id}/offers/{offer_id}/decline` — price negotiation is real now. Took a test
  booking through customer-offers-price → helper-counters → customer-accepts, end to end, and
  `agreed_price` came back as the *negotiated* number (9200), not `recommended_price` (8000) or
  the customer's own original offer (8000). Field names differ from the spec's placeholders —
  `proposed_price` (not `price`/`countered_price`), and the accept/decline paths are
  `/offers/{offer_id}/accept` / `/decline` (not `/accept-counter`). Also confirmed live:
  counter-offer requires the same verified payout account as `/accept` does, undocumented in
  the endpoint's own description.
  - **Architectural wrinkle, resolved without any client-side estimation**: `CreateBookingRequest`
    gained `customer_offer_price`, but there's still no endpoint to edit a booking's price after
    creation — and the price range (`min/recommended/max`) is only known once a booking is
    created. Rather than guess/replicate the server's pricing formula client-side (explicitly
    asked not to), `FairPrice.tsx` now re-creates the booking (cancelling the first one) with
    `customer_offer_price` set only if the customer actually moved the slider — using
    `BookingRequestContext.lastBookingRequest` to replay the exact original payload, never a
    reconstructed one. No-op (no extra API calls) if the price was left at the recommended value.
  - `HelperJobRequest.tsx` (Accept/Counter/Decline) and `Offers.tsx` (countered-offer review,
    now with a real Decline button alongside Accept) were already built UI-ready from the spec
    and needed only field-name/path corrections, not new UI work.
- `GET /geo/route` — real road-routing + ETA between two coordinates, auth required, degrades
  to a straight-line Haversine fallback when OSRM is unavailable (confirmed live: it currently
  always falls back, `is_fallback: true` — OSRM isn't deployed yet). Wired into `BookingMap`
  (both the Leaflet and 3D variants) for a real route line + a distance/ETA chip; will start
  tracing actual roads automatically once OSRM comes online, no frontend change needed.
- `POST /tracking/ws-ticket` — a second, dedicated WebSocket ticket type for live tracking.
  Re-tested live the same way as the messaging one: **still blocked**, identical `403
  Forbidden` on every candidate path. The infra-level block wasn't fixed, only new REST
  endpoints were added — so `LIVE_LOCATION_BACKEND_SPEC.md` (a REST push/poll alternative)
  remains the real path to a live-moving map pin, not this ticket.
- `POST /helpers/become` — activates helper capability on an existing (customer) account.
  Confirmed live it does **not** change the account's `role` field (stays `"customer"`) — this
  is a dual-capability account, not a role conversion, consistent with `HelperProfilePage.tsx`'s
  pre-existing "Switch to customer app" button text. Wired into `Account.tsx`'s "Become a
  helper" button: calls this directly and skips straight to `/helper/services` (the first real
  profile-setup step), instead of the old behavior of dumping an already-authenticated user
  into the separate phone/name/OTP signup wizard meant for brand-new users.

**Map upgrade**: added a real 3D/tilted map (`src/components/map/BookingMap3D.tsx`, MapLibre GL
+ MapTiler vector tiles, extruded buildings, animated camera fitting) as an opt-in upgrade over
the existing flat Leaflet/OpenStreetMap map (`BookingMapLeaflet.tsx`, kept as-is). `BookingMap.tsx`
is now a thin dispatcher: renders the 3D version if `VITE_MAPTILER_API_KEY` is set (free tier,
no credit card, same "code now, key later" pattern as LocationIQ), otherwise falls back to the
flat version with identical props either way — nothing breaks for anyone running without that
key configured.

## 9. Session 4 continued (2026-12-14, same day) — live hands-on testing round

User drove a real browser session as both customer and helper, reporting issues as found. All
fixed and pushed the same session:

- **"See all services" was two dead ends**: `Home.tsx`'s "See all" button had no `onClick`, and
  the "More" tile was hardcoded `active: false` with fake "Coming soon" copy — meanwhile the
  backend has 19 real categories and only 5 were ever reachable. Built `AllServices.tsx`
  (`/services`), fetching every active category live. For the 14 without hand-authored issue
  options, `getServiceCategory()` now builds an honest generic flow instead of silently
  defaulting to Cleaning's irrelevant questions for an unrelated service.
- **Role badge, three rounds of fixes**:
  1. Added a pulsing "online" ring (`animate-ping`) to the badge dot — helpers only pulse while
     actually toggled online (`HelperJobContext`, read via a new non-throwing
     `useHelperJobOptional` so the shared badge doesn't crash on customer screens where that
     provider isn't mounted); customers have no online/offline concept in this app, so theirs
     always pulses while in use.
  2. The badge was `position: fixed` pinned to the viewport corner, independent of each screen's
     own content — collided with per-screen header controls that happened to land near there
     too (e.g. `HelperHome.tsx`'s message button). Moved to a reserved row in normal document
     flow instead, pushing content down rather than floating on top of it.
  3. Refined further: that reserved-row placement stays the safe universal default (most
     screens are just a plain page title with nothing to anchor the badge to), but the two
     screens with a real greeting/address block (`Home.tsx`, `HelperHome.tsx`) now place it
     inline under the address instead, via a new `AppShell` prop `roleTagPlacement="none"` plus
     an exported `RoleTag` — reads better grouped with the identity info it's describing.
- **PWA updates weren't reaching open tabs**: `registerType: 'autoUpdate'` downloads and
  activates a new service worker in the background on deploy, but never forced an
  already-open tab to actually reload onto it — confirmed live by checking the Vercel
  dashboard directly: the correct commit showed "Ready" in production while the device kept
  rendering an old build. This was a real, recurring source of "nothing changed" reports
  this session. Fixed in `src/main.tsx`: forces one reload the moment a new service worker
  actually takes control, plus polls for an update every 60s while the tab is visible so a
  long-lived session notices a new deploy without needing a navigation to trigger it.
- **Helper matching uses a stale, manually-declared address, not real position** — confirmed
  live with a real repro: registered a helper's address ~8km from a test customer, then
  physically stood next to that customer with the same device. The app still showed the
  helper 8.19 km away. Confirmed why: a helper has exactly one lat/lng pair (`PUT /users/me`),
  and both `GET /helpers/nearby`'s `distance_km` and whatever `/bookings/{id}/match` uses
  internally can only read from that same field — there's no live/current-location concept
  anywhere. Documented as **Part 2** of `LIVE_LOCATION_BACKEND_SPEC.md` (already sent to the
  backend dev) — needs a genuinely separate "current location" field distinct from the
  declared address, pinged by the helper's app while online, with matching preferring it when
  fresh. Until that ships, `HelperHome.tsx`'s own area/location button had no `onClick` at all
  (same dead-button pattern as the earlier customer `Home.tsx` bug) — wired it to the existing
  `HelperAreaHours.tsx` screen, which already does real GPS-first location updates via
  `PUT /users/me`, so there's at least a working one-tap manual override today.
- **Broken candidate avatars, two combined bugs**: (1) `fallbackAvatarUrl()` called out to a
  third-party image service (`i.pravatar.cc`) for any candidate with no real photo — can be
  blocked by common ad/privacy browser extensions, with nothing further to fall back to;
  confirmed this is what the user was seeing (broken-image icons on every candidate card,
  none of the test accounts had uploaded a real photo). (2) `Offers.tsx`, `HelperProfile.tsx`,
  `Tracking.tsx`, `JobInProgress.tsx` all rendered avatars via a plain `<img>` with no
  `onError` handling, even though `UserAvatar.tsx` (used elsewhere) already had that recovery
  logic — so a *real* photo URL that 404s (the known backend `/storage` bug) also had nowhere
  to fall back to. Fixed both: `fallbackAvatarUrl()` now generates a local inline SVG (colored
  circle + initial) instead of a network request, so it can never fail to load regardless of
  extensions/network filtering; all four screens switched to `UserAvatar`.
- **Avatar initials were seed-derived, not name-derived**: the fallback's "initial" came from
  hashing a UUID/phone seed, which is why it sometimes showed a random digit instead of a
  letter. Added a `name`/`fallbackName` prop to `fallbackAvatarUrl()`, `UserAvatar`, and
  `EditableAvatar`, and threaded each person's real display name through every call site
  app-wide (`candidates.ts`, `Offers.tsx`, `HelperProfile.tsx`, `Tracking.tsx`,
  `JobInProgress.tsx`, `WaitingForHelper.tsx`, `Account.tsx`, `HelperProfilePage.tsx`,
  `Home.tsx`, `HelperHome.tsx`) so the fallback always shows that person's first letter,
  Gmail-style — never a character derived from an id.

## 10. Session 4 continued (2026-12-14, same day) — booking data loss + fake price bug

Reported live: "the fair price was 7200, when I click to get helpers, but I decided to go back
I saw 21,000." Two separate bugs, both fixed:

- **`FairPrice.tsx` had hardcoded fake fallback prices** (`?? 18000`, `?? 21000`, `?? 24000`) —
  leftover mock defaults from before the real backend was wired up (session 3). These silently
  rendered whenever `BookingRequestContext.priceRange` was `null`, which is exactly what the
  user hit. Removed them entirely: if `bookingId`/`priceRange` are missing when this screen
  renders, it now redirects back to restart the request instead of ever fabricating a number.
- **Root cause of `priceRange` becoming `null`**: `BookingRequestContext` was pure in-memory
  React state, and mobile browsers routinely reload a backgrounded tab — which silently wiped
  the entire in-progress booking (category, schedule, address, price, everything) back to
  defaults, not just the price. Checked that in-app "back" navigation itself was never the
  cause (`reset()` is only called on cancel / rate-and-finish, never mid-flow, and the context
  provider is mounted once at the app root so it doesn't remount on route changes) — the loss
  only happens on an actual tab reload. Fixed by persisting the context to `sessionStorage` on
  every change and hydrating from it on mount, so a reloaded tab restores exactly what was
  collected. Only cleared by an explicit `reset()`, so data still survives any amount of
  backing up through the flow — unless the customer actually changes it.

## 11. Session 4 continued (2026-12-14, same day) — counter-offer live-verified, job alert redesigned

- **"I sent a counter offer but the customer didn't see it"** — reproduced the exact flow live
  against the real backend (create booking → match → helper counter-offer → customer polls
  `GET /bookings/{id}`, precisely what `Offers.tsx`'s own 4s poll calls). Confirmed the backend
  contract and the current frontend code are both correct: a valid counter immediately shows up
  as `status: "countered"` with the real `proposed_price` on the next poll. One real thing
  caught along the way: a counter more than ±30% off the recommended price is rejected
  server-side (`BOOKING_PRICE_OUT_OF_RANGE`) — already surfaced to the helper as a real error,
  not a silent failure, since the fair-price range is shown on their screen. Given everything
  tests correctly end-to-end, the live report is almost certainly the same stale-tab/service-
  worker caching issue from earlier in this session, not a new code bug — the countered-offer
  UI in `Offers.tsx` was itself only added partway through this session, so a tab open since
  before that shipped would never show it regardless of how many counters a helper sends.
- **New-job alert redesigned** (Sally/UX): the old `IncomingJobBanner` was a full-width card
  fixed to the top of every `/helper/*` screen indefinitely until acted on — overlapping the
  role tag and reading as stuck/broken rather than a notification. Replaced with a bell icon +
  numeric badge (`JobAlertBell.tsx`) in the header, matching the standard notification pattern
  (Uber/Bolt driver apps included) instead of a persistent banner. Tapping it opens a small
  dropdown with the job summary and a View action, rather than navigating immediately. Badge
  count comes from the real `total` of matched offers (`HelperPendingJobContext`), and clears
  once the helper has actually seen it — opening the bell, or landing on that exact job's own
  request screen by any path — tracked by that job's id, so a genuinely new offer replacing a
  seen one lights the badge again on its own. The existing "New job nearby" card further down
  Helper Home (already correctly sized/placed) is unchanged.
- **Greeting simplified to "Hi, {name}"** on both Home.tsx and HelperHome.tsx — replaces the
  time-of-day "Good morning/afternoon/evening" (Home.tsx) and the always-"Good morning"
  regardless of actual time (HelperHome.tsx, never varied by hour to begin with).

## 12. Session 4 continued (2026-12-15) — chat feature live-verified, broken-photo fallback

- **"Backend dev has added chat feature"** — this was already fully built earlier this session
  (`Messages.tsx`/`HelperMessages.tsx` inboxes, shared `ConversationThread.tsx` for the actual
  thread, all of `listConversations`/`getConversationHistory`/`sendTextMessage`/
  `sendImageMessage`/`markMessagesRead` in `api.ts`) — nothing new to implement. Live-verified
  the entire real round trip end-to-end with fresh test accounts (create booking → accept →
  send text → reply → inbox listing → mark read → send image) against the real backend: zero
  schema drift, every field matches exactly. Confirmed one real backend rule along the way:
  messaging is gated on the booking being **accepted**, not just matched — attempting to message
  earlier returns a clear `409 MESSAGING_CONVERSATION_UNAVAILABLE`, already surfaced correctly as
  an error, and no screen in the app links to chat before that point anyway.
- **Chat photos had no broken-image fallback** — same `/storage` 404 flakiness as profile photos
  elsewhere, but `ConversationThread.tsx`'s image bubble had no `onError` handling. Fixed: a
  failed photo now shows a clear "Photo unavailable" placeholder (tracked per message id) instead
  of a broken-image icon.

## 13. Session 4 continued (2026-12-16) — 3D map: MapTiler key set up, real worker bug fixed

- User signed up for a free MapTiler account (100k loads/month, no card) and created an API key
  restricted to `urgenthelp-web.vercel.app` + `localhost` under Allowed HTTP Origins, then added
  `VITE_MAPTILER_API_KEY` to Vercel's environment variables and redeployed.
- **3D map still rendered blank** after that (zoom/compass controls and the MapTiler attribution
  showed, but no tiles) — diagnosed from the user's own browser console:
  `Failed to load module script: The server responded with a non-JavaScript MIME type of
  "text/html"` / `Error: Worker failed to load` for `/assets/maplibre-gl-worker.mjs`. Root cause:
  MapLibre GL's default worker URL assumes a bundler has emitted that file at a predictable path,
  but Vite never discovered/bundled it (no static import referenced it), so the request 404'd —
  and Vercel's SPA catch-all rewrite (`vercel.json`'s `/(.*) → /index.html`) served `index.html`
  for that 404 instead of a real 404, which the browser then rejected for having the wrong MIME
  type. Since tile parsing happens inside that worker, the map initialized (hence controls +
  attribution) but could never render anything.
- **Fixed** in `BookingMap3D.tsx`: `import maplibreWorkerUrl from
  'maplibre-gl/dist/maplibre-gl-worker.mjs?url'` + `setWorkerUrl(maplibreWorkerUrl)` before the
  map is constructed — Vite's `?url` suffix makes it actually bundle the real worker file with a
  proper hashed path and gives MapLibre that real URL. Confirmed via a local build that
  `dist/assets/maplibre-gl-worker-*.mjs` is now genuinely emitted (it wasn't before).
- **"i see myself in worls, i have to zoom in to see the helper and customer dots"** — the
  default camera (45° pitch, 64px fit-bounds padding) left too little vertical room in the
  tracking card's short (~280–320px) container to actually see the pins, in a mostly-sky view.
  Reduced pitch to 25° and padding to 40px, raised the `fitBounds` max zoom from 16 to 17, both
  on initial load and on the camera's first fit to the real helper/customer positions.

## 14. Session 4 continued (2026-12-16, same day) — "Book again" showed the wrong category

- **Reported via the backend dev**: booked a generator repair, paid, tapped "Book again" on
  Home, and landed on the Home-cleaning job-details UI instead. Root cause: the "Book again"
  card was 100% hardcoded mock data ("Kemi Balogun", "Laundry · last booked 12 Sep", a static
  photo) whose button navigated straight to `/request/job-details` without ever calling
  `setCategory()` — so the job-details screen just rendered whatever category was already left
  in `BookingRequestContext` from before, never the one actually just completed.
- **Fixed**: the card now reflects the customer's real last *completed* booking (fetched from
  the same `getCustomerBookings` call Home already makes), showing the real category name and
  last-booked date instead of a fabricated helper identity (no API gives a specific past
  helper's name/photo without an extra lookup, so it's dropped rather than faked). Its button
  now calls a `bookAgain()` handler that sets the real category via a new `categoryKeyForSlug()`
  lookup in `serviceCategories.ts` (reverses the backend's `category_slug`, e.g.
  `generator_repair`, back to the matching hand-authored category key, e.g. `Generator`, since
  categories are keyed by label not slug) before navigating — so the job-details screen now
  shows the correct tailored issue options for whatever was actually rebooked. The whole section
  hides itself if the customer has no completed booking yet, same pattern as the active-booking
  card above it.

## 15. Session 5 (2026-12-16 to 12-18) — map/UI polish, review submission, live-polling gaps closed

- **3D map fixes**: MapLibre's background worker (where tile parsing happens) was never actually
  bundled by Vite — nothing statically imported it, so the request 404'd and Vercel's SPA
  catch-all served `index.html` instead, which the browser rejected for the wrong MIME type. Map
  initialized (controls/attribution showed) but no tile ever rendered. Fixed by importing the
  real worker via Vite's `?url` suffix. Also fixed: street labels rendering squashed/slanted under
  pitch (forced `text-pitch-alignment`/`text-rotation-alignment: 'viewport'`), the helper map
  zooming out to the whole globe once a live GPS fix arrived (dropped reliance on `fitBounds`
  entirely for the two-pin camera — centers on the pins' real midpoint and picks a zoom from
  their straight-line distance instead), zoom/compass controls overlapping the screen's own back
  button (moved to bottom-right) and looking visually broken apart (Tailwind preflight strips the
  button styling MapLibre's CSS relies on — restored it, scoped to MapLibre's own classes).
- **"Book again" fixed for real**: was 100% hardcoded mock data (fake helper name/photo, fake
  date) and never set the booking category before navigating — rebooking always showed whatever
  category was last left in context. Now driven by the customer's real last completed booking.
- **Chat photo fallback**: `ConversationThread.tsx` had no `onError` handling, so the backend's
  known intermittent `/storage` 404s showed a broken-image icon instead of recovering (same bug
  class as the earlier avatar fix). Also live-verified the whole chat feature end-to-end — it was
  already fully built, nothing new to add.
- **`RequireAuth` added** — every screen except signup/login/splash was reachable directly by
  URL, browser back/forward, or a PWA relaunch with no account at all (`Home.tsx`'s data-fetch
  effect just silently no-op'd instead of redirecting). Now a pathless layout route wraps every
  customer/helper app route, redirecting to `/welcome-back` or `/choose-role` when unauthenticated.
- **Helpers can edit their job categories after onboarding** — `HelperServices.tsx` was
  onboarding-only (no nav link back, and its selection state was never hydrated from the saved
  profile). Now mirrors `HelperAreaHours.tsx`'s existing edit-mode pattern.
- **Notification bell dropdown overflowed off the desktop sidebar** — a fixed 288px panel inside
  a 230px sidebar spilled off-screen. Rendered through a portal instead, positioned from the
  bell's real on-screen coordinates.
- **Fair Price showed hardcoded "Home cleaning" for every booking** regardless of actual category
  — the whole "what this price covers" card was literal fake strings. Now built from the real
  category config and booking request in context; dropped the fabricated "1,240 similar jobs in
  Lagos" count too.
- **Customer saw "no one's available" when their helper countered** — `WaitingForHelper.tsx` only
  recognized a `'pending'` offer as live; a counter-offer moves the offer to `'countered'`, so the
  screen read that as "nothing left" and bounced the customer to `/request/no-helpers`. Added the
  same accept/decline counter card `Offers.tsx` already had.
- **Message buttons on `HelperNavigate.tsx`/`HelperJobInProgress.tsx`** sent the helper to the
  generic conversations list instead of straight into that booking's own thread — fixed to match
  `Tracking.tsx`'s existing (correct) behavior.
- **Helper never learned when a customer declined their counter-offer** if they'd already left the
  screen — worse, the booking vanishes from `getHelperBookings` entirely once declined
  (`helper_id` reverts to `null`, confirmed live), so there was no way to discover it after the
  fact either. Now tracks the specific booking id in `localStorage` from the moment a counter is
  sent, and `HelperPendingJobProvider`'s existing central poll checks it directly until resolved
  — surfacing a dismissible "Offer declined" banner on Helper Home plus an OS notification.

## 16. Session 6 (2026-12-20) — booking/tracking map swapped for the backend dev's JourneyMap

Pulled `JourneyMap.tsx` (and its test) out of the unmerged `feat/paystack-checkout-and-booking-ux`
branch without merging the rest of that branch's work. Replaces `BookingMap3D.tsx` (MapLibre +
paid MapTiler 3D tiles, required `VITE_MAPTILER_API_KEY`) and the Leaflet fallback entirely with
one MapLibre map on free OpenFreeMap tiles — no key needed either way now, plus a
smoothly-animated/rotating helper marker and a visual "approximate route" badge the old map
didn't have. Carried over the worker-url fix from session 5 since the branch's original file
didn't have it. `BookingMap.tsx` is now a thin adapter keeping the same props its two callers
(`Tracking.tsx`, `HelperNavigate.tsx`) already passed, so neither screen needed to change. Dropped
the now-unused `leaflet`/`react-leaflet` dependencies.

## 17. Session 7 (2026-12-22) — the big feature-port day

The backend dev's `feat/paystack-checkout-and-booking-ux` branch landed a large batch of new
backend capability this session (reviews, price estimation, Paystack, payouts, push/SSE
notifications, dual-role accounts, disputes, two-step escrow completion). Rather than merge that
branch wholesale — it has known regressions and in at least one case doesn't actually work
against the live backend — each piece was **ported individually, cherry-picked, or built fresh
against the live API**, keeping whichever version (main's or the branch's) was actually correct.
This was the single largest session of the engagement; the highlights:

- **Reviews went live**: `/reviews` endpoints were stubs until recently. `RateHelper.tsx` now
  really `POST`s a rating + comment (confirmed end-to-end with a real curl test); dropped the
  "Add a tip?" UI since no backend field or payment path exists for it. `HelperProfile.tsx` now
  shows real review comments from the public `GET /helpers/{id}/reviews`.
- **Price-estimate-first booking flow**: adopted the new `POST /bookings/estimate` endpoint so
  `WhenAndWhere.tsx` previews the fair-price range *before* a booking exists, instead of creating
  one immediately and recreating it if the price changed (the old hack). Kept two things main
  already had that the branch had regressed: `BookingRequestContext`'s `sessionStorage`
  persistence (dropping it would resurrect the Dec-14 "lost booking data on tab reload" bug) and
  the no-fake-fallback-price guard on `FairPrice.tsx`.
- **Embedded Paystack Popup checkout**: `src/lib/paystack.ts` opens the real Paystack modal via
  the backend's `access_code` instead of redirecting to a hosted page, falling back to the old
  "Continue to paystack" link when `access_code` is unavailable or the URL is still the dev
  `/mock/` placeholder (confirmed live: `authorization_url` is still mock in this environment, so
  the fallback path is what actually fires today).
- **Real helper earnings + job-done payment summary**: `HelperHome.tsx`'s "this week's earnings"
  now sums real payouts instead of a hardcoded mock (`src/mocks/helperEarnings.ts` removed).
  `JobDone.tsx`'s fully-fabricated "4 photos" + fake cash/escrow screen replaced with the real
  payment-summary version (amount paid, fee, payout status) feeding into the new review flow.
- **Firebase push + real SSE notification inbox** (purely additive): push-token registration,
  a real notifications inbox (`GET /notifications`, mark read/read-all), and a live SSE stream —
  all live-verified against the real backend. Deliberately deviated from the branch in two places:
  dropped a hardcoded fallback Firebase config that pointed at the backend dev's own personal
  Firebase project (this app has no business defaulting to someone else's project), and moved the
  FCM service worker's scope off `/` since `vite-plugin-pwa`'s own service worker already owns
  the root scope and two SW registrations can't coexist there.
- **Dual-role switcher**: `Account.tsx`'s "Become a helper" button now reads the real
  `has_helper_profile` field instead of always re-running setup — a dual-role account sees
  "Switch to helper mode" and jumps straight to `/helper/home`. Also: `LocationPicker.tsx` now
  lets a customer type a manual address when GPS can't resolve a street name (sparse
  reverse-geocoding coverage, e.g. parts of Kano), instead of only offering Retry.
- **Admin Overview + Disputes screens**, built on live admin APIs: Overview is now the post-login
  landing page (stat tiles + latest-bookings table, honest "not available yet" instead of a
  fabricated live map); Disputes filters bookings by `status=disputed` with suspend-customer/
  suspend-helper as the one real interim action, later upgraded same-session once the real
  `/admin/disputes` + `/resolve` endpoints were discovered (see below).
- **Admin console moved off `/admin/*`** to a random, non-guessable base path — a scanning
  deterrent only, not the real access boundary (that's still login + the backend's
  `role === 'admin'` check).
- **Two-step escrow payment flow ported** — the real root cause of "payment must be completed
  before this job can be marked done" stuck helpers were hitting: the live backend dropped
  `/complete` entirely in favor of helper-marks-done (`in_progress` → `awaiting_confirmation`) +
  customer-confirms (`→ completed`, which is what actually releases escrow), and now requires
  escrow to be settled before a helper can even go en-route. Main was still on the old
  single-step model — a deadlock, since a booking could never reach `in_progress` without payment
  first. Touched `api.ts`, `HelperJobWon`, `HelperNavigate`, `HelperJobInProgress`, `HelperJobs`,
  `JobInProgress`, `ReviewAndPay`, `BookingConfirmed`, and wired `ReportProblem.tsx` to the real
  dispute endpoints (was a fake `setTimeout` mock). Also live-confirmed the actual blocker behind
  all of this: `initiatePayment` returns a placeholder `checkout.paystack.com/mock/...` URL
  because this environment has no real Paystack keys configured yet — every booking is blocked
  from completing a real payment until that's fixed, regardless of branch.
- **Admin detail pages** (bookings/disputes/verifications) added to close the gap against the
  original dashboard mockup, which showed per-item detail views that only existed as flat lists.
  Discovered the real `/admin/disputes` + `/resolve` endpoints while building this — the earlier
  Disputes screen (same session) had assumed no resolution endpoint existed.
- **No-show rematch**: `POST /bookings/{id}/no-show-rematch` was found via a full live API audit
  and wasn't wired anywhere — without it, a customer whose helper accepted but never showed had no
  recourse except a full cancel (losing the already-captured escrow to a slower path). Gated by a
  short grace period after acceptance (`409 BOOKING_NO_SHOW_GRACE_ACTIVE`), surfaced as a friendly
  retry notice.
- Also this session: helper "open in Google Maps/Waze" deep links (ported, pure/no backend
  dependency, unlike the branch's broken live-GPS tracking which still 404'd at the time); a
  customer "fund escrow before dispatch" prompt (built fresh, not ported, for the same reason);
  the Fair Price slider was restored to a real `<input type="range">` after the price-estimate
  port had silently downgraded it to decorative, non-interactive divs; a stuck-`HelperJobWon`
  screen fixed after a customer cancels; a FairPrice caption clarifying why the headline price
  range and the slider's wider negotiation bounds are two legitimately different numbers; a
  counter-offer-accept race that misread a helper's own win as "job no longer available"; real
  `/helpers/me/stats` replacing `HelperProfilePage.tsx`'s hardcoded "4.9 / 212 / 98%"; and
  `HelperEarnings.tsx`/`HelperHome.tsx`/`Bookings.tsx`/`WaitingForHelper.tsx` all brought in line
  with the two-step escrow model (real earnings breakdown, an active-job banner on Helper Home,
  `awaiting_confirmation` bookings no longer vanishing from the customer's list, tracking every
  counter-offer on a booking instead of just the originally-selected helper's).

## 18. Session 8 (2026-12-23 to 12-26) — UX convention pass, payment redesign, live GPS tracking ships

- **69-screen UX convention survey**: install banner moved back to rendering only inside
  `AppShell` (home/account/list screens, never mid-flow) instead of globally; stopped badging an
  unaccepted booking green "Confirmed"; `Notifications.tsx` tabs switched to the app's established
  segmented-pill pattern; empty states on `Messages.tsx`/`HelperMessages.tsx` matched to
  `Wallet.tsx`'s icon+heading+card convention.
- **₦ symbol was visually colliding with the digit after it** — the Naira glyph isn't in this
  app's web font subsets, so the browser substitutes a different font for just that character,
  whose metrics crash into the next digit (looked like a strikethrough through every price).
  Confirmed via a zoomed screenshot + computed-style check. Fixed with `formatNgn()`
  (`src/lib/currency.ts`, inserts a thin space after the symbol) applied across every real
  ₦-amount call site app-wide.
- **Payment flow redesigned to match standard checkout UX**: eagerly fetches the real price on
  load instead of requiring a click just to reveal it; dropped a payment-method control that
  looked like a choice when card/transfer was the only option; stopped confirmation copy from
  saying "the backend" and exposing raw booking IDs to the customer.
- **Live tracking marker restyled** — the shared marker on `Tracking.tsx`/`HelperNavigate.tsx` is
  fed a one-shot GPS read of whoever is *viewing* the map (not a continuously-tracked third
  party), so styling it as a confident directional "Helper live location" arrow was misleading.
  Restyled as a plain "you are here" dot; a real directional arrow only renders when a real
  heading value is actually provided.
- **Real GPS seeded on en-route/start** — confirmed live that `POST .../en-route` and
  `POST .../start` now optionally accept a `BookingLocationUpdateRequest` body. `HelperNavigate`
  waits up to 2.5s for a GPS fix before firing en-route so this snapshot is populated for real.
- **Live GPS tracking shipped for real (2026-12-26)** — confirmed live that
  `/api/v1/ws/tracking/{id}` now does a real authorization check (403 for mismatched/not-yet-
  `en_route`) instead of 404ing outright, and live phone testing showed real, shrinking-distance
  GPS updates. **This supersedes every earlier note in this file calling live GPS tracking
  backend-blocked** — that was accurate when written, the backend has since shipped it. Ported
  the already-built, already-tested WebSocket client from `feat/paystack-checkout-and-booking-ux`
  (`useBookingTracking` hook, ticket issuance, ETA/distance formatters) into both `Tracking.tsx`
  (customer, listen-only) and `HelperNavigate.tsx` (helper, listen + GPS push), replacing the
  one-shot "where you are now" pin and the now-dead `BookingMap` component (removed outright
  2026-12-31, along with its now-orphaned `getRoute()`).
- Also: OSRM road-routing confirmed live (no longer the straight-line Haversine fallback it was
  on 2026-12-13); the counter-offer price input's native number spinner hidden (clashed with the
  brand-blue pill it sits in).

## 19. Session 9 (2026-12-31, today)

- **Admin payouts screen**: `GET`/`POST /api/v1/admin/payouts{,/retry,/sync}` existed on the
  backend with no frontend screen, nav link, or type at all — admins had no visibility into stuck
  helper payouts and no recovery path short of the database or Paystack's own dashboard directly.
  Added a Payouts tab (defaults to the Failed queue, matching the backend's own default) with
  per-row Retry/Sync actions.
- **Tier 1 (NIN + live selfie) helper verification flow shipped**: confirmed live this is a
  separate, automated pipeline from the older admin-reviewed `submitIdentityVerification` flow —
  and it's the one that actually gates `helpers/me/bank-account` (`KYC_IDENTITY_REQUIRED`). A
  fresh Tier 1 submission was approved instantly with no admin involved and immediately unblocked
  bank-account linking, while the old doc-upload flow left that gate blocked even once
  "submitted." New `HelperIdentityTier1.tsx` (NIN, live selfie, consent) at
  `/helper/identity-tier1`. **Real, reproducible backend bug found across 4 separate live test
  accounts**: every real Tier 1 submission `502`s with `STORAGE_OPERATION_FAILED` even though the
  verification is actually approved underneath, and `/verification/status` then `502`s the same
  way for that user afterward too. Worked around (retry once, treat a resulting `409
  VERIFICATION_ALREADY_REVIEWED` as success) rather than left broken. **Flagged to the backend dev
  as having gotten worse since**: re-tested with a brand-new helper account today and the
  submission left *no record at all* this time (`GET /verification/status` →
  `is_id_verified: false, latest_verification: null`) — meaning it can now fail outright with
  nothing to recover, not just mis-report a real approval. This currently blocks the entire
  helper-job-accept pipeline for any helper without a pre-existing bank account (accept requires
  a payout account → payout account requires Tier 1 → Tier 1 submission fails outright).
- **Three more unused backend endpoints consumed** (found via a fresh full OpenAPI-vs-`api.ts`
  audit): `cancel-preview` (`CancelBooking.tsx` now shows the server-authoritative fee/refund
  breakdown and cancellability message instead of a client-side guess), `reject-face-mismatch`
  (new card on `Tracking.tsx` while a helper is `en_route`, comparing them against their Tier 1
  KYC-verified selfie, 100% refund if rejected), and `warranty-callback`/`.../resolve` (new
  `WarrantyCallback.tsx` screen, linked from `Bookings.tsx` for any `warranty_included` completed
  job). A fourth candidate (`auth/email/send`/`verify`) turned out not to be a real gap —
  `VerifyEmail.tsx` already covers the same outcome via the authenticated `users/me/email` pair.
- **iOS PWA status-bar overlap fixed**: reported via a screenshot — the back/forward chevrons in
  `FlowHeader` (and every screen's top row generally) were rendering under the system status bar's
  time/battery icons when installed as a standalone PWA on iOS, because `index.html`'s
  `viewport-fit=cover` + `black-translucent` status bar style draws the web view full-bleed with
  no safe-area padding, and the arrows sat inside the strip iOS reserves for status-bar gestures.
  Fixed globally with one rule — `#root { padding-top: env(safe-area-inset-top) }` — rather than
  patching every header individually; it's `0` in a normal browser tab and on non-notched devices,
  so nothing else changes. Can't be visually re-verified in this toolchain (`env()` only returns
  non-zero on a real notched iPhone in standalone mode; headless Chrome always reports `0`) — flag
  for a real-device check.
- **Install prompt added pre-auth**: `InstallAppBanner` previously only rendered inside `AppShell`
  (post-login screens), so a first-time mobile visitor never saw an install nudge until after
  finishing signup. Added to `ChooseRole.tsx`, the first screen a fresh visitor actually lingers on
  (`Splash.tsx` auto-redirects in 1.8s, too fast to matter).
- **Note on "auto PWA update on every feature," since it came up again**: this was already solved
  2026-12-14 (section 7/9 above) — `src/main.tsx` forces a reload the moment a new service worker
  takes control, plus polls for an update every 60s while the tab is visible, and it's still in
  place and unchanged. Nothing new was needed here.
- Also this session: removed `getRoute()` (dead since `BookingMap.tsx` was deleted in session 8),
  an API-base-URL-fallback/9.95km-rounding-threshold doc clarification, and an em-dash cleanup
  pass across all user-facing copy.
