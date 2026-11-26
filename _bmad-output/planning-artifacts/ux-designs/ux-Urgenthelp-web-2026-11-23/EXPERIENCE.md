---
name: Urgent Help — Profile & Personal Info
status: final
updated: 2026-11-23
---

# Urgent Help — Profile & Personal Info Experience Spine

> Scoped run: the customer and helper profile hub + personal-info editor screens — `/account`, `/personal-info`, `/helper/profile`, `/helper/personal-info`. Trigger: `GET /api/v1/users/me` is now wired and is the account's source of truth (`AuthContext.profile`), but several screens still show stale local-context values or fabricated numbers instead of it. Paired with `DESIGN.md` in this same workspace. No PRD/source doc was supplied for this run — IA and field lists are reconstructed from the live routes in `src/router.tsx`, the existing screen implementations, and the `UserProfile`/`HelperProfile` types in `src/lib/api.ts`; flagged `[ASSUMPTION]` where behavior is proposed rather than observed.

## Foundation

Mobile-first responsive web (React + React Router + Tailwind), inside the existing `AppShell` two-pane layout (sidebar at `md`+, bottom tab bar on mobile) — unchanged by this spine. `DESIGN.md` is the visual identity reference; this spine is the behavior reference. Two data sources feed these screens: `UserProfile` (`GET /api/v1/users/me`, already fetched into `AuthContext.profile` for every logged-in user) and `HelperProfile` (`GET /api/v1/helpers/me`, **not yet fetched anywhere in the app** — this spine is its first consumer, scoped to the helper hub and editor only).

Priority for this spine is **content honesty** — every badge, chip, and number on screen must trace to a real backend field, no exceptions — the same principle the prior onboarding spine applied to loading states, now applied to displayed data.

## Information Architecture

| Surface | Reached from | Purpose |
|---|---|---|
| `/account` | Customer bottom nav / sidebar | Customer profile hub: avatar, name, verification strip, menu (Personal info, Addresses, Payment, Notifications, Safety, Help, Refer), Become a helper, Log out |
| `/personal-info` | `/account` → "Personal info" | Edit full name, view phone (read-only), view/trigger email verification, edit address |
| `/verify-email` | `/account` banner or `/personal-info` email row | Existing OTP-style email verification flow — unchanged, now also reachable from the verification strip |
| `/helper/profile` | Helper bottom nav / sidebar | Helper profile hub: avatar, name, verification strip (Phone/Email/ID), real stats (rating, jobs done, trust score), services summary, menu (Personal info, Area and hours, Payout, Notifications, Help), Switch to customer, Log out |
| `/helper/personal-info` | `/helper/profile` → "Personal info" | Edit full name, view phone (read-only), view email (read-only — no email-verify entry point currently wired for helpers, see `[ASSUMPTION]` below), edit address, edit bio |
| `/helper/verify-identity` | Verification strip "ID" chip when action-needed | Existing ID-upload flow — unchanged, now also reachable from the strip instead of only during onboarding |

Two scope boundaries, both flagged rather than invented: `[ASSUMPTION]` `HelperPersonalInfo.tsx` currently has no email row at all, and no screen wires `requestEmailVerification`/`verifyEmailOtp` for the helper track — `/verify-email` is only linked from the customer `Account.tsx`. This spine adds a read-only email row to the helper editor (parity with customer) but does **not** invent a helper email-verify entry point, since `/verify-email`'s own flow was never scoped to helpers — flagged for product: should helpers be able to verify email the same way customers do? And for IA closure: every field in `UserProfile`/`HelperProfile` now has a home — a display slot (header, verification strip, stat tile, services summary) or an editable row — except `nearest_landmark`, `certifications`, `availability_schedule`, and `category_ids` editing (categories are editable via the existing `/helper/services`, linked from the summary; the other three have no editor anywhere in the app, onboarding included). Those three stay out of scope for this run — noted as `[NOTE FOR UX]` in Component Patterns rather than invented here.

## Voice and Tone

Microcopy for these screens. Brand voice lives in `DESIGN.md.Brand & Style`.

| Do | Don't |
|---|---|
| "Verified" / "Action needed" on verification chips | "✓" with no label, or "Pending" (ambiguous — pending what, by whom?) |
| "Confirm {email} to secure your account." (existing banner copy, kept) | "Your email is unverified!" (alarmist) |
| "4.9 ★ · 212 jobs done" style stat captions, singular/plural handled ("1 job done" not "1 jobs done") | A stat with no unit or context ("4.9" alone with no label) |
| "Services" as the section label for a helper's categories | "Skills" or "Specialties" (inconsistent with `HelperServices.tsx`'s own "What do you offer?" heading) |
| "Not set" for an empty optional field (existing `PersonalInfoView.tsx` pattern, kept) | Blank space with no indication the field is simply empty vs. broken |
| "Couldn't load your stats. Retry." for a failed `GET /helpers/me` | Hiding the whole profile page or showing a full-page error for a partial-data failure |

## Component Patterns

Behavioral. Visual specs live in `DESIGN.md.Components`.

| Component | Use | Behavioral rules |
|---|---|---|
| Profile header card | Top of `/account` and `/helper/profile` | Avatar is `EditableAvatar` (existing upload-on-tap behavior, unchanged). Name reads `profile.full_name` first, falling back to local context only when `profile` hasn't loaded yet — never the reverse (fixes the current `Account.tsx` priority, which prefers stale `AuthSetupContext` names over the live fetch). The header's own badge (if any) is the **aggregate** state — see Verification strip. |
| Verification strip | Below the header card, both hubs | Three chips for helpers (Phone, Email, ID), two for customers (Phone, Email — no customer ID-verify flow exists). Each chip's state is a direct read: Phone ← `is_phone_verified`, Email ← `Boolean(email_verified_at)`, ID ← `is_id_verified` (`HelperProfile`, helper-only). An "Action needed" chip is tappable and routes to the matching flow; a "Verified" chip is not tappable (no action to take). The header card's aggregate badge renders only when every chip in the strip reads Verified. |
| Stat tile row | `/helper/profile` only | Fetched via `GET /api/v1/helpers/me` on mount (new — not fetched anywhere today). While in flight: three `DESIGN.md.skeleton-block` placeholders, same grid shape as the loaded state, so layout doesn't jump. On success: Rating (`avg_rating`, one decimal + star glyph), Jobs done (`completed_jobs_count`, pluralized), Trust score (`trust_score` — see State Patterns open question on scale). On failure: the three tiles collapse to one inline row — "Couldn't load your stats." + Retry (`{colors.danger}` text) — the rest of the page (header, verification strip, menu) remains fully usable regardless. |
| Services summary | `/helper/profile`, below stats | Reads `HelperProfile.categories` (same fetch as stats — shares loading/error state with the stat tile row). Renders as a "Services" label + wrapping row of `service-chip`s, or an empty state ("No services selected yet — add some") if the array is empty. The whole block is tappable and routes to `/helper/services`; individual chips are not independently tappable. |
| Personal info editor | `/personal-info`, `/helper/personal-info` | Existing `PersonalInfoView.tsx` row-list pattern, extended with two new row types: a **read-only verified-state row** (Phone, Email — shows the value plus an inline "Verified"/"Action needed" tag, matching the strip's states but inline rather than chip-shaped) and a **multi-line text row** (Bio, helper only — `textarea`-style, same edit-in-place interaction as single-line rows). Address row added to the helper editor (currently absent); both editors write address via `PUT /api/v1/users/me` (unchanged — already wired). |
| Menu row | Both hubs | Unchanged from current implementation — icon circle, label, chevron, navigates on tap. |

`[NOTE FOR UX]` `nearest_landmark`, `certifications`, and `availability_schedule` (all on `HelperProfile`) have no editor anywhere in the app — including onboarding. Not added as new editor UI in this run; flagged for a future pass if the product wants helpers to manage them post-onboarding.

→ Composition reference: [`mockups/key-helper-profile.html`](mockups/key-helper-profile.html) — `/helper/profile` fully verified with stats loaded (Flow 1) and ID action-needed with stats mid-fetch (Flow 2), side by side. The three personal-info editor screens are spine-only (no mock) — they reuse the existing `PersonalInfoView` row pattern with no new layout risk. Spine wins on conflict.

## State Patterns

| State | Surface | Treatment |
|---|---|---|
| Profile not yet loaded | Header card, either hub | `AuthContext.profileLoading` true — name/phone fall back to last-known local values (existing behavior in `AuthContext`), never to a blank or a fabricated placeholder. Avatar shows the last-known `profilePhotoUrl` or the existing default image. |
| Verification chip — Verified | Strip, either hub | `{colors.success}` fill, check icon, not tappable. |
| Verification chip — Action needed | Strip, either hub | `{colors.warning}` fill, tappable, routes to `/verify-email` (Email) or `/helper/verify-identity` (ID). Phone realistically never reaches this state post-signup (OTP verification is required to obtain tokens at all — see the prior onboarding spine) but the chip still reads the real field rather than being hardcoded "Verified," in case a future account-recovery path ever leaves it false. |
| Stats loading | Stat tile row, helper hub | Three skeleton blocks, same grid. No spinner, no numbers — an empty tile reading "4.9" or "0" while loading would be a lie either way. |
| Stats loaded | Stat tile row, helper hub | Real values render; skeleton swaps out in place, no layout shift. |
| Stats failed | Stat tile row, helper hub | Collapses to one row: danger text + Retry. Retry re-fires `GET /helpers/me` only — does not reload the whole page or refetch `UserProfile`, which already succeeded. |
| Trust score scale `[ASSUMPTION]` | Stat tile, helper hub | `HelperProfile.trust_score` has no documented range in the OpenAPI schema (no `minimum`/`maximum`). This spine assumes a 0–100 scale and renders it as a bare number with a "Trust score" label — **not** a star rating, percentage sign, or progress bar, since none of those are confirmed-correct for the actual scale. Flagged for the backend dev to confirm before a richer visual (meter, percentage) is built. |
| Services empty | Services summary, helper hub | "No services selected yet — add some" in `{colors.ink-soft}`, same tap-through to `/helper/services` as the populated state. |
| Address unset | Personal info editor, both | Existing `PersonalInfoView.tsx` "Not set" treatment, kept as-is. |
| Email unset | Personal info editor, customer | Existing behavior (email is optional on `UserProfile`): row shows "Not set" with no verification tag, since there's nothing to verify yet. |
| Avatar upload in flight | Header card, either hub | Existing `EditableAvatar` spinner-over-image treatment — unchanged, already correct. |
| Avatar upload fails | Header card, either hub | Existing behavior: reverts to the prior image silently (`EditableAvatar.tsx`'s `catch { setPreview(null) }`). `[ASSUMPTION]` carried over, not changed by this spine: no error message surfaces today — a user whose upload fails (e.g. a server error) just sees the photo quietly revert, with no explanation. Flagged as a non-blocking gap, not fixed here (surfacing it would mean adding an error slot to `EditableAvatar` itself, which is shared well beyond these two screens). |

## Interaction Primitives

- Tap the profile header avatar to open the file picker and upload immediately (existing `EditableAvatar` behavior, unchanged — no separate "edit" mode gate).
- Tap an "Action needed" verification chip to navigate straight to its verify flow; a "Verified" chip has no interaction.
- Tap anywhere in the services summary block to navigate to `/helper/services`; this is a read-only summary, not an inline editor — there is no drag, reorder, or inline-remove interaction on the chips themselves.
- Personal-info editors keep the existing single `Edit` → form-mode → `Save changes`/`Cancel` pattern from `PersonalInfoView.tsx` — this spine does not introduce per-field inline editing or autosave.
- Retry on a failed stats fetch re-fires only that request — no full-page reload, no navigation.

## Accessibility Floor

Behavioral. Visual contrast lives in `DESIGN.md` (see the flagged warning-chip contrast issue there — must be resolved before ship, not just at design time).

- Verification chips are real buttons (`<button>`) when tappable, not styled `<div>`s with a click handler — screen readers must announce them as actionable. A "Verified" chip (no action) renders as a plain labelled `<span>`, not a disabled button, so assistive tech doesn't announce a control that does nothing.
- Each chip's accessible name states both the subject and the state explicitly: `aria-label="Email verification: action needed"` / `"Email verification: verified"` — not just "Email" with color as the only state signal.
- Stat tiles are not interactive; each is a labelled group (`aria-label="Rating: 4.9 out of 5"` etc.) so a screen-reader user gets the unit/context that's otherwise conveyed visually by the small caption.
- The stats-failed Retry button follows the same pattern as the onboarding spine's inline-error Retry: `aria-live="polite"` announcement of the failure, keyboard-reachable, re-fires on Enter/Space.
- Services summary's tap target is the whole block (meets the 44×44 floor trivially at its card size); individual service chips inside it are not separately focusable, since they're not independently actionable — avoids a confusing tab stop that does nothing on activation.
- `EditableAvatar`'s upload button already carries `aria-label="Change profile photo"` (existing, correct) — unchanged by this spine.

## Inspiration & Anti-patterns

- **Lifted from marketplace trust patterns (Airbnb host stats, Uber driver rating cards):** a compact three-up stat row plus a verification strip is the established vocabulary for "can I trust this person" in a two-sided marketplace — adopted here rather than inventing a bespoke layout, since Urgent Help is structurally the same shape (customers trusting helpers).
- **Rejected — a single generic "Verified ✓" badge with no breakdown:** the current implementation's unconditional `BadgeCheck` is exactly this anti-pattern — it tells the viewer nothing about *what* is verified, and worse, it's shown even when nothing is. The three-chip breakdown replaces it because phone/email/ID are independently meaningful (a customer booking a helper cares specifically about ID verification, not just an undifferentiated checkmark).
- **Rejected — inventing a visual for `trust_score` before its scale is confirmed:** a progress bar or percentage would imply more precision than is currently known about this field. Shipping a bare number now and a richer visual later (once confirmed) beats shipping a confidently wrong meter today.
- **Rejected — fabricating a stat with no backing field** (the current "98% on time"): replaced with `trust_score`, a field that actually exists, per the Discovery decision to prioritize honesty over a nicer-looking-but-fake three-stat row.

## Responsive & Platform

No new breakpoint behavior — these screens already live inside `AppShell`'s existing two-pane responsive layout (sidebar `md`+, bottom tab bar mobile), unchanged by this spine. The verification strip and stat tile row both wrap as 3-column grids at every width down to small mobile (`grid-cols-3`, existing pattern from the current stat tiles) rather than scrolling horizontally — three items never need a carousel.

## Key Flows

### Flow 1 — Helper checks their standing before a shift (Chidinma, five minutes before heading out)

1. Chidinma opens `/helper/profile`. Her name and phone render instantly from the already-cached `AuthContext.profile` — no wait.
2. The verification strip shows Phone: Verified, Email: Verified, ID: Verified — all green, nothing to do.
3. Below it, the stat tile row shows three skeleton blocks for a beat while `GET /helpers/me` resolves, then fills in: **4.8** rating, **37** jobs done, **82** trust score.
4. **Climax:** she glances at the services summary and sees "Cleaning, Laundry" — confirms she's still signed up for the right categories before she heads out, without needing to tap into `/helper/services` to check.

Edge case: if the stats fetch is slow or fails (poor connection, heading out the door), the rest of the page — her name, verification strip, menu — is already fully usable from the `UserProfile` fetch alone; only the stats row shows the Retry state, never blocking her from reaching Area & hours or Payout from the menu below.

### Flow 2 — New helper's ID verification lapses, she's prompted where she actually is (Amara, mid-week, logged in to check a job)

1. Amara opens `/helper/profile` to look at a job in her queue, not to fix her account.
2. The verification strip shows ID: **Action needed** (her first document was rejected, `is_id_verified` is false) — she notices it in passing, as a tappable warning chip, rather than needing to already know something's wrong.
3. **Climax:** she taps the ID chip directly from the hub — no need to remember that re-verification lives under a specific menu item — and lands on `/helper/verify-identity` to re-upload.
4. She submits a new document; `refreshProfile()`-style re-fetch (existing pattern from `HelperVerifyIdentity.tsx`) updates `is_id_verified`, and the next time she's on `/helper/profile`, the chip reads Verified.

### Flow 3 — Customer edits their address from the hub, not onboarding (Tunde, moved apartments)

1. Tunde opens `/account` → "Personal info".
2. He sees his current address (persisted from `/address` during signup, or last edited here) under the Address row, taps Edit.
3. **Climax:** he updates the address text and taps Save — `updateProfile({ address })` fires, the row updates in place, and the next time anyone looks at his profile (including a future helper-matching flow that might read his address), it's current.

Failure: the save fails (network) → the existing `PersonalInfoView.tsx` inline error pattern surfaces ("Could not save your changes. Please try again."), the form stays in edit mode with his typed address intact, and he can retry without re-typing anything.
