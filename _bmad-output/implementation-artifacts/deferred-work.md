- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Fix the 401 refresh/session-expired auth-layer behavior separately.
  evidence: It is a pre-existing auth behavior, not required to implement or verify the helper offer lifecycle.
- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Implement the currently inert Call action in booking tracking.
  evidence: It is pre-existing tracking UI behavior outside the server-status feature.
- source_spec: `_bmad-output/implementation-artifacts/spec-manual-helper-selection-and-tracking.md`
  summary: Add automated test infrastructure and lifecycle coverage for helper selection and polling.
  evidence: The project has no test script or test framework, so this requires a separate testing-tooling slice.
