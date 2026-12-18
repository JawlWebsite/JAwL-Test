# JAwL implementation roadmap

Baseline f41ac94, reviewed against SPEC v1.0 §§1–85 and founder decisions. All unchecked items are open and unclaimed. Add agent, base SHA and scope beside an ID while working. Mark complete only with evidence in PROGRESS. Priorities below follow risk and §84 dependencies. Apply §§1–3, 8, 11–15 and 73–80 throughout.

- [x] W1 — Reconcile source, migrations and tests. Establish shared checkpoints and isolated SQL tests.

## P0 · Phase A security and preservation
- [ ] G2-audit (Codex, 68d4e91) — reconcile all 85 sections and founder findings
- [x] R2 — Added a Windows owner guide, settings inventory, status query and separate fresh install bundle.
- [x] R3 — Restricted deploy.yml to manual dispatch on main with matching full commit input and repository approval variable.
- [x] R1 — Replaced separate 0006 upgrade steps with a single guarded transaction in the release ZIP.

- [x] A3-review — Integrated Claude’s privilege and direct-access tests, reconciled permissions through 0023, restricted identity sequences, guarded vote closure and added a read-only registration age summary. See docs/proposals/README.md.
- [x] A3-review2 — Integrated independent tests, enforced finite amounts and seeded missing voting policies in 0026.

- [x] A1 — Registration integrity (§§19–24, 74–75). Local tests cover retained identity, retry, session checks, validated applications and versioned consent. Hosted verification remains in A5.
- [x] A2 — Local recovery and abuse controls (§§20, 25–26, 36, 75). Owner reassignment tested in review.sql. See A5 for hosted rehearsal.
- [ ] A3-live — Inspect actual Supabase grants, provider withdrawal and default privileges during isolated setup.
- [ ] A2-live — Verify Turnstile, trusted proxy routing, backup factor and owner recovery on isolated Supabase alongside A5. Review residual post-CAPTCHA lockout and fallback quotas.
- [x] A3 — Migration 0009 enforces typed configuration, optimistic concurrency, version-linked audits and provider readiness on publication and rollback. Founder switches reflect setup.
- [x] A4 — Added populated migration, rollback and encrypted local restore checks plus docs/MIGRATIONS.md and backup guidance.
- [ ] A4-live — Configure off-site schedule and rehearse full Auth, DB and Storage recovery in isolation before accepting real data.

## P1 · Finish Phase A and founder independence

- [x] A5 — Added reserved login protections, PKCE link cleanup, animated welcome, status refresh, decision history and bilingual browser fixtures.
- [ ] A5-live — Run SMOKE_TESTS.md in isolated Supabase, including confirmation email delivery controls, redirects, synthetic namespace trigger, both TOTP factors and stable Google linking.
- [x] A6 — Separated auth, member and founder screens with shared types and community ID. Migration 0011 adds registry metadata and policy references.
- [x] B1 — Added migration 0012 and Founder Studio drafts, history, validation, import/export, registration controls, bilingual blocks and branding preview.
- [x] B1-navigation — Migration 0020 and Studio control five bilingual tabs, visibility, order, icons, default screen and Spiral appearance. Verified publication, reactivation, history and preservation locally.
- [x] B1-review — Bilingual field comparison, version conflicts, validated history and audited restore. See §77 scenario 16 in docs/TESTING.md.
- [x] B1-content — Migration 0021, bilingual information sections, public footer, login and registration instructions, structured FAQ, dividers and internal links with validated destinations.
- [x] B1-appearance — Migration 0022 and bilingual presets for accent, mode, typography and text size. Preview contrast and narrow screen checks in Chromium.
- [ ] B1-extension — Complete §18 image, statistics and layout blocks, uploaded branding, scheduled publication, accessibility review and optional statistics module. Verify remaining §77 Studio scenarios with D1.
- [x] B2 — Added versioned numeric action designer, visual expression trees, server validation and generated member estimates in migration 0013 and src/energy.
- [x] B2-templates — Added seven editable action templates, formula summaries, unit conversion examples and tests of coefficient and reward changes across versions.
- [x] B2-questions — Migration 0024 adds private bilingual report questions, numeric-only calculations and explicit gallery projection. Includes answer validation and review against pinned choices.
- [x] B2-catalog — Migration 0025 adds versioned bilingual categories, description, instructions and photo guidance, icon choices, ordering and a member filter.
- [x] B2-defaults — Versioned numeric defaults and editable member prefill.
- [x] B2-rounding — Use the same versioned rounding in estimates and approvals.
- [x] B2-units — Add alternate entry units for duration, distance and energy in generated fields.
- [ ] B2-extension — Add independent reward policies and limits, structured evidence settings, named coefficients, conditional operations, additional unit checks, fixed and individually reviewed outcomes, scheduled changes and full §33–35 validation. Ensure no retroactive changes.

## P2 · Functional community release

- [x] C1 — Added catalog reporting, private proof and consent, clarification, atomic approval, review quotes and ledger issuance. Seeded 11 optional provisional drafts separately.
- [ ] C1-extension — Custom actions, suspended contributor guidance, daily and weekly limits, duplicate detection, image content validation, upload quotas, abandoned upload reconciliation, custom action notifications and full isolated Storage verification remain required.
- [x] C2 — Added exact-recipient transfers, private paged wallet, balance and savings totals, confirmation and receipt retry handling.
- [ ] C2-extension — Audited correction workflow, reconciliation of unresolved requests across devices and hosted verification of numeric precision and concurrent transfer retries.
- [x] D1 — Added Energy Spiral and grid, public totals, consent-checked feed, anonymous guest photo viewer and JPEG re-encoding Edge Function.
- [ ] D1-extension — Profiles, personal gallery filters, additional theme and layout options, pinch and pointer gestures, upload abuse controls, physical PWA installation, scale testing and isolated photo delivery verification.
- [x] D2 — Added notifications, photo reports, safety and deletion requests, audited moderation and consent enforcement.
- [ ] D2-extension — Complete moderation categories, notifications for announcements and security events, request processing, privacy controls and member profiles. Confirm age and privacy requirements before launch.
- [x] E1 — Added proposal drafts and review, versioned governance settings, immutable weights, ballots, results and decision tracking.
- [ ] E1-extension — Publication, draft quotas, source weights, closure audit and scheduling, category and eligibility editor, multi-asset policy interfaces, proposal moderation and additional threshold, race and duplicate-account tests.

## P3 · Complete administration and validate delivery

- [x] F1 — Added MFA-restricted founder dashboard, audit pages and CSV/JSON reports by month, action and accounting boundary.
- [ ] F1-extension — Granular future role editor, service diagnostics, navigation, growth and approval trends, category and governance reports and verified export downloads.
- [x] F2 — Defined Connect interfaces and synthetic provenance, permission, revocation and second-asset tests. Added future branch and integration guides.
- [ ] F2-extension — Connect registry UI, versioned OpenAPI schemas, persistent event outbox, revocable verified identity references and mock configurable asset voting weights. No production external ingress.
- [x] G1 — Added concurrent approval and populated preservation scenarios, acceptance evidence matrix and security rotation guidance.
- [ ] G1-extension — Full verification of §77–80 against an isolated provider environment, image bytes, mobile installation, authorization review and every remaining matrix item in docs/TESTING.md.
- [x] G2 — Added README and remaining guide set, PWA manifest, icons, scoped service worker and production bundle test. Development package only.
- [x] G2-candidate — Prepared 0025 source candidate, read-only upgrade checks, release and backup runbooks, Edge handler checks, hosted smoke plan and checksum packaging. Production approval and hosted verification remain open.
- [x] G2-history — Reconciled historical hosted tests and RTL registration usability.
- [ ] G2-extension — Verify setup and restore with isolated Supabase, real mobile installation and the completed acceptance matrix. Update the final release report before requesting founder deployment approval.
