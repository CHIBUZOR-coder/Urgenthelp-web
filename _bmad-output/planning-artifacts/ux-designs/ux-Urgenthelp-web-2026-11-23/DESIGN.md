---
name: Urgent Help — Profile & Personal Info
status: final
updated: 2026-11-23
description: Customer and helper profile hub + personal-info editor screens, redesigned to surface real fetched account data (verification state, trust signals, helper stats and services) in an industry-standard pattern. Inherits the product's existing light theme wholesale — no new brand work — but formalizes two color tokens (success, warning) that already exist in tailwind.config.ts and promotes them from ad-hoc Tailwind utility classes to first-class, reusable tokens.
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
  success: '#16A34A'
  success-bg: '#F0FDF4'
  warning: '#F59E0B'
  warning-bg: '#FFF8EB'
  notice-bg: '#EDF2FC'
typography:
  display:
    fontFamily: 'Outfit, system-ui, sans-serif'
    note: 'Headings, stat numerals — font-display utility'
  body:
    fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif'
    note: 'Default body font, set on html/body'
  h1-page:
    fontFamily: '{typography.display.fontFamily}'
    fontSize: 22px
    fontWeight: 600
    note: 'Page titles: Account / Profile / Personal info'
  stat-value:
    fontFamily: '{typography.display.fontFamily}'
    fontSize: 20px
    fontWeight: 600
    note: 'Large numeral in a stat tile (rating, jobs done, trust score)'
  field-label:
    fontFamily: '{typography.body.fontFamily}'
    fontSize: 12px
    fontWeight: 600
    letterSpacing: 0.02em
    note: 'Uppercase field label in Personal Info rows'
rounded:
  card: 20px
  card-lg: 32px
  pill: 999px
spacing:
  screen-x: 20px
  screen-x-md: 32px
  stack-sm: 8px
  stack-md: 24px
components:
  profile-header-card:
    radius: '{rounded.card-lg}'
    background: '{colors.panel}'
    border: '{colors.line}'
    padding: 16px
    avatar-size: 56px
  verification-chip:
    radius: '{rounded.pill}'
    height: 28px
    verified-bg: '{colors.success-bg}'
    verified-text: '{colors.success}'
    action-bg: '{colors.warning-bg}'
    action-text: '{colors.warning}'
    font-size: 12px
    font-weight: 600
  stat-tile:
    radius: '{rounded.card}'
    background: '{colors.panel}'
    border: '{colors.line}'
    padding-y: 14px
    value: '{typography.stat-value}'
    label-color: '{colors.ink-soft}'
    label-size: 12px
  service-chip:
    radius: '{rounded.pill}'
    height: 32px
    background: '{colors.notice-bg}'
    text: '{colors.brand}'
    font-size: 13px
    font-weight: 600
  skeleton-block:
    background: '{colors.panel-2}'
    radius: '{rounded.card}'
    animation: 'pulse, 1.5s'
  menu-row:
    icon-bg: '{colors.panel-2}'
    icon-color: '{colors.ink-soft}'
    text: '{colors.ink}'
    chevron: '{colors.ink-faint}'
  field-row:
    label: '{typography.field-label}'
    label-color: '{colors.ink-faint}'
    value-color: '{colors.ink}'
    input-border-idle: '{colors.line}'
    input-border-active: '{colors.brand}'
---

## Brand & Style

The profile hub and personal-info editor are where a user goes to check "is my account in good standing" and to fix anything that's wrong — not a place for brand expression. This spine inherits Urgent Help's light theme wholesale (same tokens as the onboarding/auth spine in this project's prior run) and spends its design effort on one thing: making every number and badge on these screens *true*. Two screens in the current implementation show fabricated or unconditional data (a permanent checkmark next to every name regardless of verification status, and a flat "98% on time" with no backing field) — this spine replaces both with real, honestly-labeled signals, in the same spirit as the "honesty first" principle the onboarding spine established for loading states. Here it applies to content, not just motion: never show a badge, number, or checkmark the backend didn't actually return.

The aesthetic posture is calm and credential-like — closer to a bank app's account screen or a marketplace's trust badges (Airbnb host stats, Uber driver rating) than a social profile. Verification reads as infrastructure, not decoration.

## Colors

- **Brand Blue (`{colors.brand}`)** — unchanged role: the one CTA color (Edit, Save, "Become a helper"), plus the `service-chip` fill for a helper's categories (a tint of the notice-bg family, not a saturated badge — services are informational, not actionable).
- **Success (`{colors.success}` / `{colors.success-bg}`)** — reserved exclusively for a verification chip in its *verified* state. This token already exists in `tailwind.config.ts` (`#16A34A`) but the current implementation bypasses it with raw Tailwind `emerald-50`/`emerald-700` classes in `HelperVerifyIdentity.tsx`. This spine formalizes it as the one green in the system — do not introduce a second green or reuse `emerald-*` utilities directly.
- **Warning (`{colors.warning}` / `{colors.warning-bg}`)** — reserved for a verification chip in its *action-needed* state and the existing "Verify your email" banner pattern on `Account.tsx`. Also already defined in `tailwind.config.ts` (`#F59E0B`) but currently hand-rolled as `amber-*`/`#FFF8EB` inline — same formalization as success.
- **Danger (`{colors.danger}`)** — unchanged: inline error text only, never a badge fill. A failed `GET /helpers/me` fetch on the stats row uses danger text + Retry, not a red card.
- **Ink / Ink Soft / Ink Faint** — unchanged hierarchy: Ink for names and values, Ink Soft for supporting labels and stat captions, Ink Faint for field labels and placeholders.

Contrast check for the new tokens: Success (`#16A34A`) on Success-bg (`#F0FDF4`) ≈ 4.6:1; Warning (`#F59E0B`) on Warning-bg (`#FFF8EB`) ≈ 2.9:1 — **below** AA for normal text at this exact pairing. Treat Warning-bg chip text as bold 12px+ (large-text AA threshold is 3:1, still tight), or darken the warning text token for this specific chip to `#92400E` when used on `warning-bg`. Flagged `[ASSUMPTION]` pending a contrast pass — do not ship the literal `#F59E0B`-on-`#FFF8EB` pairing for small text without this adjustment.

## Typography

Page titles (`Account`, `Profile`, `Personal info`) use `{typography.h1-page}` — smaller and less ceremonial than the onboarding flow's 28px auth headings, because these are destination screens a user returns to repeatedly, not a one-time ceremony. Stat numerals (rating, jobs done, trust score) use `{typography.stat-value}` — `font-display`, bold, large enough to scan at a glance in the three-up grid. Field labels in the personal-info editor use `{typography.field-label}` — small, uppercase, `ink-faint` — identical treatment to the existing `PersonalInfoView.tsx` pattern, now named as a token rather than implicit Tailwind classes.

## Layout & Spacing

Same horizontal rhythm as the rest of the app: `{spacing.screen-x}` (20px) mobile, `{spacing.screen-x-md}` (32px) at `md`, inside the existing `AppShell` two-pane layout (unchanged — this spine does not touch navigation chrome). Vertical stacking between major blocks (header card → verification strip → stats → services summary → menu → footer actions) uses `{spacing.stack-md}` (24px); within a block, `{spacing.stack-sm}` (8px).

The verification strip and stat tiles are both horizontal scan rows — 3 items, equal width, `gap-2` — matching the existing stat-tile grid already built in `HelperProfilePage.tsx` (kept, now bound to real data instead of literals).

## Elevation & Depth

Unchanged from the base theme: `shadow-card` on nothing in this spine — profile cards use border + fill only (`{colors.panel}` on `{colors.surface}`), consistent with how `Account.tsx` and `HelperProfilePage.tsx` already render their cards. No new shadow language introduced.

## Shapes

`{rounded.card}` on stat tiles and field rows; `{rounded.card-lg}` on the profile header card and the main content card (existing pattern, unchanged); `{rounded.pill}` on every chip (verification chips, service chips) and every full-width action button. Pills continue to mean "status or action," card-radius continues to mean "contains information" — same logic the onboarding spine established.

## Components

- **Profile header card** (`{components.profile-header-card}`) — avatar (`EditableAvatar`, `{components.profile-header-card.avatar-size}` = 56px, up from the current 44–56px inconsistency between `Account.tsx` and `HelperProfilePage.tsx` — standardize both to 56px), name, and **at most one** aggregate verification badge (see Verification chip below) — never an unconditional `BadgeCheck`. Phone number sits below the name in `{colors.ink-soft}`.
- **Verification chip** (`{components.verification-chip}`) — pill, 28px tall, two states only: *Verified* (`{colors.success-bg}` fill, `{colors.success}` text, small check icon) and *Action needed* (`{colors.warning-bg}` fill, `{colors.warning}`-family text per the contrast note above, tappable — routes to the relevant verify flow). Rendered three-up in a horizontal strip (Phone · Email · ID for helpers; Phone · Email for customers, since this app has no customer ID-verification flow) directly below the header card. The header card's own aggregate badge is "all applicable chips verified," not a fourth independent signal.
- **Stat tile** (`{components.stat-tile}`) — unchanged visual shape from the existing `HelperProfilePage.tsx` three-up grid (value + label, centered, bordered card), now explicitly bound: Rating ← `avg_rating` (one decimal, star glyph), Jobs done ← `completed_jobs_count` (integer), Trust score ← `trust_score` (see State Patterns for the open question on its scale). Helper-only — customers have no equivalent `HelperProfile` stats.
- **Service chip** (`{components.service-chip}`) — small pill per category in `HelperProfile.categories`, read-only, rendered in a wrapping row under a "Services" label on the helper hub. Tapping anywhere in that summary block (not the individual chips) routes to `/helper/services` to edit — the chips themselves are a summary, not an inline editor.
- **Skeleton block** (`{components.skeleton-block}`) — `{colors.panel-2}` fill, `{rounded.card}`, gentle pulse, used **only** for first-load of read-only dashboard data (the stats row, the services summary) while `GET /helpers/me` is in flight. This is a deliberate departure from the onboarding spine's "no skeleton, ever" rule — that rule governs submit-flow loaders (a button in flight), not a dashboard reading data on mount. See Do's and Don'ts for the explicit boundary.
- **Field row** (`{components.field-row}`) — unchanged from the existing `PersonalInfoView.tsx` pattern (label above value, inline edit-in-place). New rows added to the existing row set rather than a new component: `Address` on `HelperPersonalInfo.tsx` (currently missing entirely), `Bio` on both personal-info screens where applicable.
- **Menu row** (`{components.menu-row}`) — unchanged from the existing `Account.tsx`/`HelperProfilePage.tsx` row list (icon circle, label, chevron).

## Do's and Don'ts

| Do | Don't |
|---|---|
| Show a verification badge only when the backend field it represents is actually true | Render a permanent `BadgeCheck` next to every name regardless of `is_phone_verified`/`is_id_verified` (the current `Account.tsx`/`HelperProfilePage.tsx` behavior) |
| Use `{colors.success}` / `{colors.warning}` (already defined in `tailwind.config.ts`) for verification state | Reach for raw `emerald-*`/`amber-*` Tailwind utilities, as `HelperVerifyIdentity.tsx` currently does |
| Display a stat only when the backend returns a real field for it (`avg_rating`, `completed_jobs_count`, `trust_score`) | Hardcode a plausible-looking number ("98% on time") that has no corresponding API field |
| Use a skeleton block for a read-only dashboard fetch on page load (stats row, services summary) | Use a skeleton for a submit-action loader — that's the onboarding spine's honesty-ladder territory (spinner → "still working" → error+retry), not this one |
| Make an "Action needed" verification chip tappable straight to the relevant flow (`/verify-email`, `/helper/verify-identity`) | Show "Action needed" with no way to act on it from that screen |
| Keep the services summary on the helper hub read-only, linking out to `/helper/services` to edit | Build a second inline category editor duplicating `HelperServices.tsx` |
