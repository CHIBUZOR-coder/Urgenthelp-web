- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Fix the 401 refresh/session-expired auth-layer behavior separately.
  evidence: It is a pre-existing auth behavior, not required to implement or verify the helper offer lifecycle.
- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Implement the currently inert Call action in booking tracking.
  evidence: It is pre-existing tracking UI behavior outside the server-status feature.
- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Add automated test infrastructure and lifecycle coverage for helper selection and polling.
  evidence: The project has no test script or test framework, so this requires a separate testing-tooling slice.
- source_spec: `_bmad-output/implementation-artifacts/spec-customer-tracking-after-helper-accepts.md`
  summary: Restore the accepted helper's name, avatar, and conversation context when tracking is reopened after a reload.
  evidence: The booking offer exposes only a helper ID, the customer helper-profile endpoint is not present in the frontend API, and booking request context is memory-only.
- source_spec: `_bmad-output/implementation-artifacts/spec-customer-tracking-after-helper-accepts.md`
  summary: Add automated regression coverage for acceptance handoff when test infrastructure is introduced.
  evidence: The repository has no configured test runner, so adding coverage requires a separate testing-tooling slice.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Integrate nearby-helper discovery and reverse-geocode previews into customer location flows.
  evidence: The user selected payment and payout history as the first deliverable; discovery is an independent feature slice.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Integrate customer/helper messaging after the backend documents its WebSocket connection URL and protocol.
  evidence: The current Swagger issues a WebSocket ticket but does not document how to open or use the realtime connection.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Add the admin role flow and console for user, verification, category, and booking operations.
  evidence: Admin operations need a separate role-protected UI and the user deferred admin for now.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Integrate server notification preferences into account settings.
  evidence: This is independent of payment and payout history and was deferred by the scope split.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Clarify and integrate the separate auth email OTP endpoints if the backend confirms their intended signup flow.
  evidence: The existing authenticated user email flow is already wired and the user deferred the duplicate auth pair pending backend clarification.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Correct helper job tab pagination when status filtering happens after fetching raw server pages.
  evidence: HelperJobs filters each raw API page client-side while retaining the unfiltered total, so a tab can show an empty page or inaccurate page count even when matching jobs exist. This predates payment and payout work.
- source_spec: `_bmad-output/implementation-artifacts/spec-payment-and-payout-history.md`
  summary: Clear shared paginated-list loading state when a view is disabled for missing authentication.
  evidence: usePaginatedList returns before clearing initialLoading when enabled is false; unauthenticated Bookings and HelperJobs views can therefore remain on skeletons. HelperEarnings now has a local sign-in state, but the shared hook behavior predates this slice.
