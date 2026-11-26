# Adversarial Accessibility Review - Honesty-First Loading Ladder

**Scope:** accessibility contract only, in the spine pair `DESIGN.md` + `EXPERIENCE.md` (read-only), cross-checked against `src/components/Spinner.tsx`, `src/components/Skeleton.tsx`, `src/screens/auth/{Phone,YourName,VerifyCode,YourAddress,ReturningUser,ForgotPassword}.tsx`, `src/lib/api.ts`, `src/components/shell/{FlowScreenShell,FlowHeader}.tsx`, and `.memlog.md`.

## Overall verdict

The ladder itself is well-conceived - real `REQUEST_TIMEOUT_MS` (api.ts:2,46), polite announcements, input preservation, and a bounded three-rung progression that genuinely maps to the code. But as a *contract* it is not implementable safely as written: it mandates real `disabled` for the whole flight (EXPERIENCE.md:63/83/110) while simultaneously forbidding focus movement on error (EXPERIENCE.md:109), which strands keyboard/screen-reader users on `<body>` after every failed submit; it contains no `prefers-reduced-motion` rule anywhere despite mandating a continuously rotating spinner; and its timeout-announcement mechanism depends on live regions that must exist before their content - a detail the spine never states and that the existing codebase pattern (fresh `{error && <p aria-live>}` mounts) gets wrong on every screen. Contrast claims are arithmetically correct **only on white**, and fail AA on the actual mobile background.

**Findings: 3 high, 4 medium, 2 low (9 total).**

---

## Findings

### 1. HIGH - Real `disabled` drops focus to `<body>` mid-flight; no focus rule for the 15s failure state

- **WCAG:** 2.4.3 Focus Order (A); related 4.1.2 Name, Role, Value (in-flight label changes inside a disabled button are not reliably announced).
- **Location:** EXPERIENCE.md:63, :83, :110 (mandates real `disabled` for the full flight); EXPERIENCE.md:109 (error announced "without moving focus"); DESIGN.md:142, :157 ("real `disabled`").
- **Why it fails:** The two rules interact destructively. A keyboard user tabs to Continue/Verify/Save and activates it, the button becomes `disabled`, and Chrome/Firefox move focus to `<body>`. At 15s the error appears politely, but the user's focus context is gone: EXPERIENCE.md:109 explicitly forbids moving focus, so nothing recovers them - they must re-tab from the top of a multi-field form. The in-flight label/spinner inside the now-`disabled` button (EXPERIENCE.md:108 puts `role="status"` *inside* the button) may never be announced at all; disabled subtrees are skipped by many screen readers. Existing code reproduces exactly this (`VerifyCode.tsx:148`, `Phone.tsx:78`, `YourName.tsx:162` disable a focused button on activation). The memlog decision (`.memlog.md:21`) targeted double-tap at `YourAddress.tsx:121` - double-tap prevention is the goal, not `disabled` per se.
- **Concrete fix:** Choose one and state it in the Accessibility Floor:
  - **Preferred:** primary button uses `aria-disabled="true"` + `aria-busy="true"` during flight with an activation guard (early-return in submit/onClick) - identical double-tap protection, button stays focusable, AT announces the label change and unavailable state, focus never moves. Status announcements live only in the external status region.
  - **If real `disabled` is kept** (current spine): add (a) when flight starts and focus is on the button, move focus to the status region (`tabindex="-1"`), (b) after a failure, if focus is outside the form/status region, move it to the Retry control (or to box 1 on `/verify`, already specced at EXPERIENCE.md:74), (c) move the in-flight `role="status"` container *outside* the button.

### 2. HIGH - No `prefers-reduced-motion` requirement anywhere in the spine

- **WCAG:** 2.2.2 Pause, Stop, Hide (A) - animation running in parallel with content for >5s, with an "essential" exception that is arguable at best; 2.3.3 Animation from Interaction (AAA) is the direct match for vestibular-trigger spinners.
- **Location:** DESIGN.md:143 (Spinner spec: "continuous rotation", no motion caveat); DESIGN.md:79-84 (spinner tokens); EXPERIENCE.md:64, :108 (spinner behavior); EXPERIENCE.md:99-110 (Accessibility Floor - no motion item). Grep confirms **zero** `prefers-reduced-motion` occurrences in `src/`; `Spinner.tsx:5` is bare `animate-spin`, `Skeleton.tsx:4` is bare `animate-pulse`.
- **Why it fails:** The spine makes continuous rotation a load-bearing component spec and never addresses users who disable animation. A rotating 16px spinner sits in the viewport up to 15s per flight, repeatedly across a multi-step auth flow - a classic vestibular-trigger pattern. The ladder's *meaning* is entirely in text, so honoring reduced motion costs nothing.
- **Concrete fix:** Add an Accessibility Floor bullet: "Under `@media (prefers-reduced-motion: reduce)`: the spinner renders as a static icon (rotation halted), `.btn` `active:scale`/`transition` is neutralized, and skeleton `animate-pulse` (used outside this flow) becomes static. The text ladder - in-flight label, then Still working..., then error + Retry - carries all meaning; no state may depend on motion." Note at DESIGN.md:160 that the skeleton ban is a *visual* rule; `Skeleton.tsx` stays out of scope for this flow but inherits the same motion rule elsewhere.

### 3. HIGH - Timeout/error announcement depends on live regions that don't exist yet

- **WCAG:** status-announcement reliability (4.1.2-adjacent); the ladder's core promise (EXPERIENCE.md:109) fails without it.
- **Location:** EXPERIENCE.md:65 (status region), :104 (inline error `aria-live="polite"`), :109 (beat + timeout announced); DESIGN.md:144. Code: `VerifyCode.tsx:145`, `YourName.tsx:157`, `ReturningUser.tsx:110`, `ForgotPassword.tsx:136/241` all mount the live region *together with* its content (`{error && <p aria-live="polite">}`); `Phone.tsx:73` has no `aria-live` at all.
- **Why it fails:** Screen readers reliably announce changes only in live regions already present in the DOM; a region inserted atomically with its text is announced inconsistently or not at all across SR/browser pairs - and the codebase pattern an implementer will copy does exactly that on every screen. The 15s timeout message is the payoff of the entire honesty ladder; if it doesn't reach AT, the ladder is sighted-only. The spine also never specifies `aria-atomic="true"` (default `false` means only the changed fragment is read - "Still working..." may be read without context).
- **Concrete fix:** Accessibility Floor rule: "The status region is **always rendered** (empty at rest, `role="status"` + `aria-live="polite"` + `aria-atomic="true"`), mounted before any flight begins; rung text is swapped into it, never created with it. The same persistent region absorbs the notice banner, the beat, and the failure message per screen." Build must retire the ad-hoc `{error && ...}` live regions (`Phone.tsx:73` needs the attribute regardless).

### 4. MEDIUM - Two competing `role="status"` regions double-announce every flight

- **WCAG:** advisory (announcement spam); undermines EXPERIENCE.md:109's "without interrupting typing" goal.
- **Location:** EXPERIENCE.md:108 (every spinner container - inside the primary button *and* standalone - carries `role="status"` with sr-only in-flight text) vs EXPERIENCE.md:65 (the status region *also* carries sr-only text mirroring the same label). DESIGN.md:143 vs :144.
- **Why it fails:** Every submit announces "Checking..." twice (button + status region), then "Still working..." at 3s, then the error. The probe's 3s-beat spam concern is real only in combination with this duplication: one region with replace semantics announces each rung once; two regions announce the 0s rung twice and risk out-of-order speech. `role="status"` content inside a `disabled` button is additionally unreliable (see finding 1).
- **Concrete fix:** One live region per screen - the status region (DESIGN.md:144). The button's spinner container stays `aria-hidden` (as `Spinner.tsx:5` already is); the visible label swap is decorative reinforcement. Add to the Do's/Don'ts table: "Don't put `role="status"` inside the disabled primary button - the status region above it is the single announcement channel."

### 5. MEDIUM - The ladder has no completion rung and no focus handoff on step advance

- **WCAG:** 2.4.3 Focus Order (A) for SPA route changes.
- **Location:** EXPERIENCE.md:79-85 (State Patterns rungs: in-flight, still working, timeout/failure, retry - nothing for success); EXPERIENCE.md:95 ("No navigation during flight" specifies the *before*, not the *after*).
- **Why it fails:** Honesty-first means naming the wait *and* its end. On success the spinner vanishes and the route swaps; a screen-reader user hears silence until they probe the page. Screens without `autoFocus` (`YourAddress.tsx`, `/home`) leave focus wherever it was - possibly the now-unmounted button, i.e. `<body>` again. "Verified..." / "Saved..." is never announced.
- **Concrete fix:** Add a fourth rung to State Patterns: "**Resolved** - status region clears (or briefly reads the step's completion label), navigation fires, and focus moves to the new step's `h1` (`tabindex="-1"`) or its first input. Applies to every successful submit in the flow." Reuse the existing `autoFocus` pattern as fallback.

### 6. MEDIUM - Danger-on-panel contrast claim fails AA on the actual mobile background

- **WCAG:** 1.4.3 Contrast (Minimum) (AA).
- **Location:** DESIGN.md:112 ("Danger on Panel approx 4.8:1 - all clear WCAG AA"); DESIGN.md:90-92 (inline-error tokens: danger text, 14px, no background).
- **Why it fails - arithmetic verified:**
  - White `#FFFFFF` on brand `#1E4BB8` = **7.63:1** (claim 7.6) - PASS
  - Ink-soft `#5B616E` on panel `#FFFFFF` = **6.21:1** (claim 6.2) - PASS; on surface `#F5F6F8` = 5.75:1 PASS - beat text at 14px clears AA on both backgrounds
  - Danger `#DC2626` on panel `#FFFFFF` = **4.83:1** (claim 4.8) - PASS; **but** on surface `#F5F6F8` = **4.47:1 - FAIL** (below 4.5:1 for 14px normal text)
  - The claim is scoped "on Panel," yet at mobile width `FlowScreenShell.tsx:39` applies `bg-panel` only from `md:` up - on phones, errors in `Phone`/`VerifyCode`/`YourName`/`ReturningUser`/`ForgotPassword` render on surface. The 15s timeout error - the ladder's climax - fails AA on the primary target device.
- **Concrete fix:** Either darken `danger` to approx `#C81E1E` (approx 5.3:1 on surface, 5.7:1 on panel; any red with relative luminance <= 0.166 clears both) and update DESIGN.md:16/112, or pin the status region/inline error to a white chip (`bg-panel`) so the 4.83:1 claim holds as written. Restate DESIGN.md:112 covering both backgrounds.

### 7. MEDIUM - Retry (and Resend) tap targets unspecified against the spine's own 44x44 floor

- **WCAG:** 2.5.8 Target Size (Minimum) (AA, WCAG 2.2) - 24x24px; the spine's own floor is stricter at 44x44.
- **Location:** DESIGN.md:90-95 (inline-error tokens specify text size, color, weight - **no height/padding for Retry**); EXPERIENCE.md:105 (the 44x44 floor is stated only for digit boxes and the header circle, so a new control silently escapes it); EXPERIENCE.md:66 (Retry "re-fires the same request").
- **Why it fails:** Retry is the escape hatch that makes the 15s timeout non-deadly - the one control a stressed user must hit reliably, one-handed, on a phone. Rendered as a text link beside danger text it defaults to approx 20-24px of hit area, below the spine's own floor. Same gap for "Resend code" (`VerifyCode.tsx:133`, bare `text-sm` inline-flex, approx 20px tall), which EXPERIENCE.md:76 newly promotes to a primary recovery path.
- **Concrete fix:** Add to DESIGN.md inline-error tokens: `retry-min-height: 44px`, `retry-padding: 8px 12px` (inline-flex, `rounded-pill`); extend EXPERIENCE.md:105: "The 44x44 floor applies to *every* tappable control added in this flow - Retry, Resend, Change, WhatsApp pill - not just digits and the header circle." (WCAG floor is 24x24 under 2.5.8; the spine already commits to 44.)

### 8. LOW - Cooldown and Resend-availability announcements unspecified (spam + silence risks)

- **WCAG:** advisory; adjacent to 2.2.2 and the ladder's politeness goal.
- **Location:** EXPERIENCE.md:76 (Resend becomes tappable at 0 - no announcement rule), :87 (Reset cooldown row - no announcement rule); code: `ForgotPassword.tsx:138-141` puts the per-second countdown in `aria-live="polite"` (would announce "42...", "41...", "40..." every second), `VerifyCode.tsx:124-135` announces nothing when Resend mounts.
- **Why it fails:** The spine's single-status-region contract (EXPERIENCE.md:65) implicitly conflicts with ForgotPassword's second live region, but nothing says so - a literal implementer keeps both and produces per-second polite chatter, exactly the spam the probe warns about. Conversely, on `/verify` the Resend control appearing at 0s is silent to AT users, who never learn the recovery path exists.
- **Concrete fix:** State in State Patterns: "Cooldown countdown text is **not** inside a live region (it ticks every second); when the cooldown reaches 0, the status region announces once: 'Resend code available.' Rate-limit wait messages announce once on receipt, not per tick." This absorbs `ForgotPassword.tsx:138` into the single-region contract.

### 9. LOW - Spine is silent on `aria-busy`, leaving mid-flight chatter unbatched

- **WCAG:** advisory (supports 4.1.2 / polite-region best practice).
- **Location:** EXPERIENCE.md:63-66, :108-110 - `aria-busy` appears in neither spine; `grep aria-busy src/` returns nothing.
- **Why it fails:** During a flight the status region changes at 0s (in-flight label) and 3s (beat). `aria-busy="true"` on the region from flight-start until resolve lets AT defer intermediate updates and deliver one coherent terminal message - cheap insurance for the "announced without interrupting typing" promise at EXPERIENCE.md:109.
- **Concrete fix:** Accessibility Floor clause: "The status region sets `aria-busy="true"` when a flight starts and `aria-busy="false"` when it resolves (error or success), so AT delivers the terminal state as one announcement."

---

## What's already right (don't undo in synthesis)

- **Ladder bound to real time.** 15s maps to `REQUEST_TIMEOUT_MS` (`api.ts:2,46`) and the specced error copy matches the ApiError TIMEOUT message verbatim (`api.ts:68`) - implementable as written, no invented constants.
- **Polite, not assertive.** Beat and timeout use `role="status"` / `aria-live="polite"` (EXPERIENCE.md:66, :109) - correct politeness for a non-urgent wait; doesn't interrupt typing.
- **Bounded rungs.** At most three announcements per flight (label, beat, error), text *replacing* text - the anti-"Hang tight..." voice rule (EXPERIENCE.md:49-50) is genuinely honest.
- **Focus management on verify-fail exists and is right.** Boxes clear, focus returns to box 1 (EXPERIENCE.md:74; `VerifyCode.tsx:69`) - real focus restoration, spec'd and already coded.
- **Input preservation on failure.** Everything retained except the OTP (EXPERIENCE.md:81; `.memlog.md:18`) - prevents the worst timeout outcome and matches code behavior.
- **The silent-Spinner diagnosis is correct.** EXPERIENCE.md:108 documents that `Spinner.tsx:4` is `aria-hidden` with no live region and would otherwise announce nothing - right problem statement (fix per findings 1/3/4).
- **OTP inputs labelled "Digit N of 6"** (EXPERIENCE.md:103) - already implemented at `VerifyCode.tsx:114`.
- **`:focus-visible` ring preserved** on every interactive element, 2px brand (EXPERIENCE.md:107; `index.css:41-45`).
- **White/brand (7.63:1) and ink-soft/panel (6.21:1) contrast claims verified correct**; beat text at 14px clears AA on both panel and surface.
- **Errors are text, not color-alone** (DESIGN.md:110, :154) - 1.4.1 satisfied; no icon-only failure.
- **No fake latency; every spinner maps to a real request** (EXPERIENCE.md:84, :96) - the honest-by-construction posture is the right foundation for all of the above.
- **40% opacity disabled state is exempt from 1.4.3** (inactive component) - correct as the visual half; only the focus/AT half needs findings 1 and 9.
