# JAwL implementation roadmap

Baseline f41ac94, reviewed against SPEC v1.0 §§1–85 and founder decisions. All unchecked items are open and unclaimed. Add agent, base SHA and scope beside an ID while working. Mark complete only with evidence in PROGRESS. Priorities below follow risk and §84 dependencies. Apply §§1–3, 8, 11–15 and 73–80 throughout.

- [x] W1 — Reconcile source, migrations and tests. Establish shared checkpoints and isolated SQL tests.

## P0 · Phase A security and preservation

- [x] A1 — Registration integrity (§§19–24, 74–75). Local tests cover retained identity, retry, session checks, validated applications and versioned consent. Hosted verification remains in A5.
- [x] A2 — Local recovery and abuse controls (§§20, 25–26, 36, 75). Owner reassignment tested in review.sql. See A5 for hosted rehearsal.
- [ ] A2-live — Verify Turnstile, trusted proxy routing, backup factor and owner recovery on isolated Supabase alongside A5. Review residual post-CAPTCHA lockout and fallback quotas.
- [ ] A3 (Codex, 0b44585, configuration safety) — Configuration safety (§§9–10, 19, 73–76). publish_config in 0003 compares expected versions with nullable inequality. Reject null and stale versions. Validate complete typed settings, provider readiness and safe access before publication or rollback. Prevent secret-bearing fields entering public data and audit logs. Verify direct RPC rejection, cross-community isolation, reason and before/after audit history. Review definer grants and search paths against actual Supabase defaults.
- [ ] A4 — Upgrade safety (§§12–15, 78). Preserve 0006. In the next additive migration document and reconcile the unrecorded guard change after verifying its definition. Check version compatibility and separate future defaults from upgrades. Test populated fixtures across migration and rollback, including identity, balances and history. Automate encrypted off-site backup planning and rehearse isolated Auth, DB and Storage restoration per docs/BACKUP.md before real data.

## P1 · Finish Phase A and founder independence

- [ ] A5 — Identity UX (§§16, 19–26, 36–39). Add password confirmation, joining reason, readable rules, pending confirmation and membership method/date/history. Handle expired links, URL cleanup and PKCE redirects. App.Home offers Google linking even when unconfigured. Gate linking, protect synthetic addresses before public signup and prove stable identity across supported login methods. Replace emoji with one-time animated welcome. Run isolated smoke cases for all modes, methods, MFA and session revocation.
- [ ] A6 — Core (§§4–7, 37, 41). Extract typed module interfaces from App/Founder and duplicated community constants. Complete registry metadata, permission, governance and policy references. Test branch isolation. Keep Master inactive and prepare founder-managed future roles.
- [ ] B1 — Founder Studio (§§8–11, 18, 29, 71, 77). Build on config_versions and read_config. Deliver draft, bilingual mobile/desktop preview, validation, confirmation, effective dates, history/diff, safe restore and non-secret import/export. Add sanitized CMS blocks, branding, accessible theme reset and tab registry. Prove persistence after reload and member denial. Cover §77 cases 1–5 and 13–17 with D1.
- [ ] B2 — Action designer (§§30–35, 77). Version stable definitions, fields, units, evidence, limits and reward policies. Generate real forms. Use one restricted database expression evaluator for preview and approval with unit, range, overflow and division checks. Demonstrate §77 cases 6–11 without redeployment.

## P2 · Functional community release

- [ ] C1 — Energy (§§14, 30–36, 40, 52–53). Seed provisional §31 assumptions and accounting boundaries. Support custom reports, clarification, mandatory private proof, upload validation and independent publication consent. Snapshot inputs, formulas and reasoned overrides. Atomically approve, notify and issue once at 1 JAwL per 1,000 approved J initially. Test concurrent approval, daily caps and founder self-reward denial.
- [ ] C2 — Wallet (§§41–44, 54). Extend existing ledger, balances and transfer RPC with policy provenance and authorized correction workflow. Add personal totals, pending rewards, history, voting estimate, recipient search, confirmation and receipt. Verify retry safety, precision, separate assets and unchanged energy totals.
- [ ] D1 — Experience (§§4, 16–17, 25, 27–29, 50–52). Replace login-first screen with anonymous public totals and approved Spiral. Build stable touch/zoom gallery, accessible grid, viewer, personal gallery, profiles and preferences. Strip GPS/EXIF, enforce guest-specific consent and short-lived image access. Test withdrawal without reward loss, private cache exclusion, mobile layouts and PWA installation.
- [ ] D2 — Safety (§§39, 50–54). Complete account requests with history preservation, granular privacy, in-app unread notifications, content reports, moderation queues and audited decisions. Resolve minimum age and applicable privacy review with founder before launch.
- [ ] E1 — Governance (§§45–49, 77.12). Active members including zero-balance members propose. Founder reviews publication. Configure methods, deadlines, quorum and thresholds. Freeze eligibility, policy and weights including transfers at opening. Test duplicate prevention, later transfers, tally and implementation tracking without automatic privileged actions.

## P3 · Complete administration and validate delivery

- [ ] F1 — Studio (§§37–39, 70–73). Add responsive queues, service and version status, role controls, audit viewer, authorized CSV/JSON reports and statistics by boundary. Exclude transfers from savings. Document no-code limits and future audited opening-balance import.
- [ ] F2 — Connect (§§5–6, 55–70, 79). Document versioned API, events, retries, deduplication, provenance, adapters, consent, trust, suspension and conversion contracts. Test mock branch, second asset and synthetic adapter across communities. Keep Deposit, redemption, donations, treasury, exchange and actual partner connections inactive. Separate future liabilities, voting rights and environmental metrics.
- [ ] G1 — Acceptance (§§74–80). Maintain evidence for all 17 Studio scenarios, populated upgrade and preservation matrix, mock extensibility, negative authorization tests and full functional/mobile suite. Check secret rotation and service recovery. Start tests in each phase.
- [ ] G2 — Delivery (§§81–85). Complete every §82 guide including README, admin, security, migration and API instructions. Rehearse beginner setup and incremental updates. Package reviewed source ZIP with fixtures and no secrets. Report feature, no-code, security, preservation, integration and test evidence with remaining limitations. Deployment requires separate approval.
