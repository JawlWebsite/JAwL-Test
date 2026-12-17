# JAwL progress
Resume: upload this ZIP, say "continue from PROGRESS.md". Authority: docs/SPEC.md + docs/DECISIONS.md. Guides: SETUP.md, SMOKE_TESTS.md.
## Phase A: NOT COMPLETE (ready for an isolated test deployment only)
TESTED locally: 48 SQL/shell checks (PostgreSQL + Supabase stub), 8 mocked function tests; app type-checks and builds.
IMPLEMENTED, untested: screens (config-driven login/register, recovery, welcome, status, MFA, founder approvals, invitations, mode, sign-up methods, restore version), email signup/reset, Google signup/linking, serve.ts, deploy workflow, guides.
TO VERIFY LIVE: functions can read/delete auth.sessions; tokens carry session_id; CLI deploy.
PARTIAL: brute-force protection (IP header spoofable; per-username limit can lock out a user); account linking (Google only; external identities not built); welcome (simple graphic, not the specified animated spiral); config validation.
NOT BUILT: second authenticator screen, Founder-assisted member recovery (optional in spec), orphan cleanup job, correct handling of expired email links, module folder structure (7).
## Later phases (not started)
B: 8,11,18,29,33,34,71  C: 30-32,35,40,42  D: 16,17,27,28,39,50-54  E: 45-49  F: 38,60-70,72  G: 12,15,77-85 full  Future only: 55-59
## Next
Owner runs SETUP.md and SMOKE_TESTS.md; fix results; build NOT BUILT list.
