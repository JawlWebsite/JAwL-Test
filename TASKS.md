# JAwL implementation roadmap

Baseline f41ac94, reviewed against SPEC v1.0 §§1–85 and founder decisions. All unchecked items are open and unclaimed. Add agent, base SHA and scope beside an ID while working. Mark complete only with evidence in PROGRESS. Priorities below follow risk and §84 dependencies. Apply §§1–3, 8, 11–15 and 73–80 throughout.

## Release candidate · upgrade amendments A–F (Claude Code, base 71cb376)

The Founder's six required improvements to the JAwL-Test upgrade plan. Hosted steps each need separate Founder approval. Planned order: B, C, D, A, F.

- [x] RC-A — docs/MAINTENANCE.md closes every write path, defines the export and restore test, and reopens with the Data API first and register last. Rehearsed on a local Supabase stack. Dashboard steps remain hosted checks. Provider backup exception accepted for JAwL-Test only.
- [x] RC-B — 0052 pins pg_catalog, public, pg_temp on the 27 functions that lacked it, with a behavior test, a general rule in tests/privileges.sh and a postflight check. The hosted advisor reported no search_path warning after the upgrade.
- [x] RC-C — Edge Function access table in docs/SECURITY.md and a photo rate limit per member, proxied address or shared guest bucket. A trusted proxy stays required before real members. Hosted U6 pending.
- [x] RC-D — ops/snapshot_0006.sql must be identical before and after, ops/additions.sql accepts only the reviewed additions. tests/reconciliation.sh proves both, with 27 tampering cases.
- [x] RC-E — Assisted recovery v2 reviewed and deferred. See A2-assisted.
- [x] RC-F — Bundle regenerated from 99e559a and verified. UPGRADE_FROM_0006.sql SHA-256 `2eff2b24ec1532d8529d8b9b1d5220daf0eeaa2792bf0e055d1c5584f08ebdb6`. Any later change to supabase/migrations, ops/preflight_0006.sql, ops/postflight.sql or ops/upgrade.py invalidates it. Applied to JAwL-Test on 2026-12-25 with the Founder's approval, see RC-G.
- [x] Proposal-clarify (design session, base c3b18fd, claim released) — A note is required before asking for clarification or rejecting a proposal. Approved and merged on 2026-12-30. Files: src/governance/Governance.tsx, src/i18n.ts, tests/browser/auth.spec.ts.
- [x] Proposal-buttons (design session, base 4f19a0f, claim released) — Clear buttons and questions when reviewing a proposal. Approved and merged on 2026-12-30. Files: src/governance/Governance.tsx, src/i18n.ts, tests/browser/auth.spec.ts, with the agreement of the Simplify owner.
- [x] Registration-texts (design session, base 5d9a3f0, claim released) — Two registration texts, approved and merged on 2026-12-30. File: src/i18n.ts.
- [ ] Energy-units (design session, base d1236d5) — Energy in MJ and kWh from one shared component, on `design/energy-units`, waits for the Founder. Files: src/core/{number.ts,Energy.tsx}, src/member/ReportSummary.tsx, src/wallet/Wallet.tsx, src/spiral/Spiral.tsx, src/energy/{Reports,Discovery,Promotion,EnergyReview}.tsx, src/founder/Dashboard.tsx, src/style.css, src/i18n.ts, tests.
- [x] Logo-menu (design session, base 3865ca4, claim released) — Notices and Log out open from the logo, no bell and no reset button, approved and merged on 2026-12-31. Files: src/App.tsx, src/configuration/Brand.tsx, src/member/{Home,Safety,LogoMenu}.tsx, src/style.css, src/i18n.ts, tests.
- [x] English-menu (design session, base b217baf, claim released) — One-line member menu and "Waste repository" in English, approved and merged on 2026-12-30. Files: src/style.css (menu rules), src/i18n.ts, tests/browser/auth.spec.ts.
- [x] Reuse-name (design session, base c55de9e, claim released) — "מאגר הזבל" in the Community tab and Report as the first tab, merged on 2026-12-30.
- [x] Welcome-texts (design session, base 99acdb5, claim released) — The welcome screen after the first sign-in, approved and merged on 2026-12-30. Files: src/member/Welcome.tsx, src/i18n.ts, tests/browser/auth.spec.ts.
- [x] Launch-catalog (maintenance owner, base cc03cf2, claim released) — The five actions approved on 2026-12-29 as ready templates in Studio. Files: src/energy/catalog.json, demo/first-actions.test.mjs, tests/acceptance.mjs.
- [x] Phone-camera (maintenance owner, base c55de9e, claim released) — Take a photo directly on a phone. Files: src/core/photo.tsx, src/i18n.ts, src/style.css, tests/browser/auth.spec.ts.
- [ ] New-project — Plan in docs/NEW_PROJECT_HE.md. Database installed on 2026-12-30. Every hosted step waits for the Founder.
- [x] RC-G — JAwL-Test upgraded from 0006 to 0052 without a data backup, by the Founder's explicit choice. Existing data and definitions are identical to the baseline and only the reviewed additions exist. The project stays closed.
- [ ] RC-H — Reopen JAwL-Test following docs/MAINTENANCE.md section 4, then the hosted smoke plan. Done: settings and functions (2026-12-26) and the controlled test (2026-12-27, see PROGRESS). Open: registration after RC-I, then the rest of the smoke plan. Each needs separate Founder approval.
- [x] RC-I — 0053 fixes registration, which failed at 0052 because the 0010 guard ran before Auth stored app metadata. Tested against real local Auth. Applied to JAwL-Test and register deployed on 2026-12-27. Registration passed there the same day, see PROGRESS.
- [ ] Release-readiness (maintenance owner, base f0347df) — See PROGRESS.md and docs/LAUNCH_READINESS_HE.md. Open: the Founder's wording, the hosted acceptance run (approved 2026-12-28, waiting for the first report), a hosted backup and publishing the site, see docs/HOSTING_HE.md.
- [ ] Event-accounts — ops/accounts.mjs and the password form are built and tested locally on 2026-12-29. Open: running the tool, which needs the chosen project and separate approval.
- [x] Founder-credit (maintenance owner, base df31806) — migration **0062**, claimed 2026-12-29. The Founder records a catalog action for a member, built and tested locally. Applied to JAwL-Test on 2026-12-29. See docs/proposals/founder-credit.md.
- [ ] Help-button (**built and tested locally on 2027-01-01, waits for the Founder's approval of the text and the merge**, maintenance owner, base 315cce3) — Founder request 2027-01-01: a help icon in the header opens a short, friendly explanation of how to use the app. The text of the Studio page "Help" replaces the built-in one. No migration. Files: src/configuration/Help.tsx, src/configuration/Navigation.tsx, src/App.tsx, src/i18n.ts, src/style.css, demo/help.test.mjs.
- [ ] Transfer-source (**0068 on JAwL and merged to main on 2026-12-31, waits for the Founder to publish**, maintenance owner, migration **0068** claimed) — Founder request 2026-12-31: each transferred jAwL names the action it was earned by. Oldest first, shown to sender and recipient in the wallet only. Files: supabase/migrations/0068, src/wallet/Wallet.tsx, demo/wallet.mjs, src/i18n.ts, ops.
- [ ] Register-hints (**built and tested locally on 2026-12-31, merged to main 2026-12-31, waits for the Founder to publish**, maintenance owner) — Founder request 2026-12-31: the registration form says which field is missing or wrong before it is sent. Files: src/auth/Forms.tsx, src/i18n.ts, src/style.css. No migration, no function change.
- [ ] Quick-action (**built and tested locally on 2026-12-30, merged to main, waits for publish**, maintenance owner, base d157260) — Founder request 2026-12-30: adding an action in the Founder panel got too long. A short form with a category "Other", and the approved permanent action "Promoting the jAwL idea". Files: src/energy/QuickAction.tsx (new), Designer.tsx, catalog.json, src/founder/Founder.tsx, src/i18n.ts. No migration.
- [ ] Transfer-note (**built and tested locally on 2026-12-30, 0067 on JAwL and merged to main the same day, waits for the Founder to publish**, maintenance owner, base 5de86d9, migration **0067** claimed) — Founder request 2026-12-30: a wallet transfer carries a reason, a photo or both, at least one is required. Extended the same day: the photo in the Spiral for members after approval, and conditional transfers. Hosted application waits for approval.
- [ ] Fixed-reward (**built and tested locally, 0066 applied to JAwL-Test on 2026-12-29, waits for the Founder to publish the rule and try it**, maintenance owner, base c266376, migration **0066** claimed, next free 0067) — Founder request 2026-12-29: one jAwL for each approved report, energy still shown per member and for the community, and an optional limit of reports per member per day, both set in Studio. Files: src/energy/CurrencyPolicy.tsx, EnergyReview.tsx, Reports.tsx, QuickReport.tsx, src/member/Overview.tsx, src/i18n.ts. Local only.
- [ ] Simplify (**built and tested locally, waiting for the Founder's review, 0065 applied to JAwL-Test on 2026-12-29**, maintenance owner, base 19d5af5) — Founder request 2026-12-29: one main action on each member screen. Votes, community, wallet search, account, Spiral. Also lets the Founder correct the quantity of any pending report. Files: src/governance, src/community, src/wallet, src/member, src/spiral, src/energy/Reports.tsx, src/style.css, src/i18n.ts. Local only. Please do not edit these files until the claim is released.
- [x] Limit-hints (**texts approved and merged on 2026-12-29, claim released**, second Claude, base d974d5a, branch design/limit-hints) — The Founder sees in Studio what an action's limits allow, and which actions automatic approval cannot cover. Also counts every report as one in the short form (Founder decision 2026-12-29, src/energy/QuickReport.tsx). No migration.
- [x] Report-distance (**approved and merged on 2026-12-29, claim released**, second Claude, base 19c1844, branch design/report-distance) — Distance field in the short report form and a clear reason for a used photo. No migration.
- [x] Auto-limit (**approved and merged on 2026-12-29, claim released**, second Claude, base 19d5af5, branch design/auto-limit) — Studio opens an action without limits with a daily limit equal to its cap per report. No migration.
- [x] Quick-report (**0063 and 0064 applied to JAwL-Test on 2026-12-29**, maintenance owner, base fa15a1d) — migrations **0063** (report without a quantity) and **0064** (Founder's photo, unnamed until the member agrees), built and tested locally, then installed with the Founder's approval. Functions, columns, constraints, triggers and grants equal a local build, and existing rows are unchanged.
- [ ] Second-photo-private — Optional, after launch. The joined version is in use by the Founder's decision. A later version could store two files: the action photo keeps the duplicate check and may be published. The context photo is a separate private file that may be reused.
- [ ] RC-J — Prepared and tested locally on 2026-12-29, order in docs/SECURITY.md. Functions deployed to JAwL-Test on 2026-12-29. Next: hosted checks and the publishable key on the website. Move the client and all four functions from the legacy anon and service_role keys to the new publishable and secret keys before Supabase retires them.
- [x] RC-K — The Founder sees only the authenticator code after the password, and 0054 requires the second factor for the Founder's own transfers. Applied to JAwL-Test on 2026-12-27.
- [x] RC-L — Display name in the header, display name and username in Account.
- [x] RC-M — Dashboard opens once, the Founder menu matches its section heading, and five settings forms refuse unchanged values. This check is in the client only. The server still accepts an identical version with the correct expected version.
- [x] RC-N — One switch shows the typed password in sign-in, registration, recovery and password reset. It starts hidden and turns off when the form changes.
- [x] Guest-layout (**approved by the Founder and merged into dev/reconciliation on 2026-12-28, claim released**, second Claude, base 0f29754, branch design/guest-layout) — First screen for guests: Log in and Register above the Spiral on a phone, Spiral left and form right on a computer. No migration.
- [ ] UX-prelaunch — Built and tested locally on 2026-12-28, see PROGRESS.md. Open: the Founder's look on JAwL-Test. No active claim.
- [x] Studio-options (**texts approved by the Founder and merged into dev/reconciliation on 2026-12-28, claim released**, second Claude, base d926ecd, branch design/studio-options, reserves 0060) — Points name, menu position and an uploaded logo in Founder Studio. Also the menu above for members, the report screen after sign-in and the "העברת jAwL" heading. 0060 is not applied to any hosted project and needs separate approval.
- [x] Side-menu (second Claude, base 82a0731, branch design/side-menu) — App menu at the side and Founder sections above, both in view while scrolling. tsc, 30 app, 46 Chromium (one new), 27 demo, build and PWA checks passed. No overflow from 320 to 1440 px in both languages. No SQL changed, so SQL suites were not run. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. Not published.
- [x] Name (second Claude, base c21b90b, branch design/name) — The site writes jAwL everywhere, defined once in src/core/name.ts. The saved symbol and history are unchanged, no migration. tsc, 30 app, 44 Chromium, 27 demo, build and PWA checks passed, and no old spelling was found in the demo as guest, member and Founder in both languages. SQL suites not run as no SQL changed. It also carries the Founder's new default community rules. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. Not published.
- [x] Wallet-heading (second Claude, base 78451a6, branch design/wallet-heading) — The transfer form is headed "העברת הג׳אול", in the Founder's words. tsc, 30 app, 44 Chromium, 27 demo, build and PWA checks passed. No SQL changed, so SQL suites were not run. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. Not published.
- [x] Logo (second Claude, base 5b1527e, branch design/logo) — Delivered and verified locally: the Founder's gold coin, version B, as the default logo, browser tab icon and app icons. No migration. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. Not published.
- [x] RC-O — Member name centered in the header, and a JAwL wordmark in connected letters with a dot above and below in place of the spiral and text. The interim drawing is replaced by the Logo delivery. Stored settings keep the name "spiral" for this default logo.
- [x] RC-P — The six bottom tabs keep whole words at 320 px in both languages. Fixed with UX-prelaunch on 2026-12-28.
- [x] VR-1 (second Claude, base b4489d3) — Visual redesign with the dark green look as default. Approved by the Founder and merged into dev/reconciliation on 2026-12-26. Claim released. Not deployed. No migration used. See PROGRESS.md and docs/VISUAL_ACCEPTANCE.md.

## Walkthrough and demo

- [x] Demo-walkthrough-blockers — Reproduced and repaired legacy estimates, Discovery uploads, the unexplained proof prerequisite and selected-step contrast. Actual UI regressions and evidence are in PROGRESS. Claim released for Founder review.
- [x] Visual-redesign-2 (Codex, base 99cc631) — Founder dashboard and member reporting visual pass, shared app shell and real-browser visual acceptance. Claim released. Evidence and remaining reference-fidelity gap: docs/VISUAL_ACCEPTANCE.md; Founder visual review pending.
- [x] Visual-redesign-1 — Approved design system on member reporting and Founder operational dashboard, with real-browser screenshots and unchanged workflows. Claim released for Founder visual review; see PROGRESS.
- [x] Walkthrough-visual — Investigated persisted currency and second assessment; delivered the reporting and Founder operation screens, actual-browser checks and screenshots. Claim released for Founder visual review; see PROGRESS. Native Windows rate provenance remains unknown.
- [x] Walkthrough-operations (second Claude, base 5f61b2e) — Member overview, notices that open their record, Wallet and Votes opening on content, separate decision dates, collapsed filters and RTL fixes. Approved by the Founder and merged into dev/reconciliation on 2026-12-26. Claim released. Not deployed. No migration used.
- [x] Walkthrough-recipient (Codex, base b63718a, migration 0051) — Active-community username or partial-name search, five-result and server-side search limits, explicit selection, bilingual feedback and unchanged atomic transfer. Production, demo, SQL, browser, privilege and upgrade checks in PROGRESS. Claim released; hosted C3a pending.
- [ ] Catalog-draft — The Founder approved the six actions and a 20,000 cap on 2026-12-27, see docs/proposals/action-catalog-draft.md. The six coefficients were checked at their sources. On JAwL-Test the Founder published the conventional dryer action on 2026-12-28. Cycling and cold wash followed the same day, both v1. The Founder then merged walking and cycling into one action, now one template. Open: publish it and hide the separate cycling action (no reports yet). Measured power waits for a better way to prove savings. The heat-pump dryer is held back at the Founder's request. No active claim.
- [x] Catalog-templates (second Claude, base 49fddb6) — The six approved actions are ready-made choices in the Action designer, from src/energy/catalog.json. Texts approved by the Founder and merged into dev/reconciliation on 2026-12-27. Nothing is created or published automatically. No migration. Claim released.
- [x] Author note (maintenance owner, branch design/author-note on top of design/reuse c6203b1, migration 0058) — Delivered and verified locally: A one-way note from the Founder to the author of a forum topic or library item, with the approval or later, visible only to those two. Merged into dev/reconciliation on 2026-12-27. Claim released. Applied to JAwL-Test on 2026-12-27. 0058 must reach a project before a website containing it.
- [x] Reuse (second Claude, base 6a92349, branch design/reuse, migration 0057) — Delivered and verified locally: the reuse store in the Community tab. Applied to JAwL-Test on 2026-12-27. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. 0057 must reach a project before a website containing it.
- [x] Knowledge (second Claude, base 086b5e2, branch design/knowledge, migration 0056) — Delivered and verified locally: knowledge library and workshops in the Community tab, settings defined once in rule_areas and shared with the forum, labelled member cards. Approved by the Founder, merged into dev/reconciliation and applied to JAwL-Test on 2026-12-27. Claim released. 0056 must reach a project before a website containing it. The reuse store follows as a separate delivery.
- [x] Forum (second Claude, base 0599441, branch design/forum, migration 0055) — Delivered and verified locally: Community tab, topics, replies, reports, moderation, no-code rules with history, links to and from proposals. Approved by the Founder, merged into dev/reconciliation and applied to JAwL-Test on 2026-12-27. Claim released. 0055 must reach a project before a website containing the tab. Knowledge library and reuse store follow as separate deliveries.
- [x] Walkthrough-trust (**approved by the Founder and merged into dev/reconciliation on 2026-12-28, claim released, 0061 applied to JAwL-Test on 2026-12-29**, second Claude, base 0440744, branch design/trust, reserves 0061, local building and testing only) — After review, implement three Founder MFA-controlled grants and test actual authorization, revocation, evidence, atomic issuance, consent and preserved history. Issuance-only timing settled on 2026-12-27, see docs/DECISIONS.md. Needs a migration, so coordinate the number and owner with the integration owner first.
- [x] Walkthrough-sharing (second Claude, base 7f77960) — New catalog reports and discoveries preselect member sharing with a visible opt-out, guests start off, saved choices unchanged. Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Claim released. Not deployed. No migration used.
- [x] W1 — Reconcile source, migrations and tests. Establish shared checkpoints and isolated SQL tests.
- [x] Demo-start — Implemented the isolated local demo shell with all six synthetic identities, the real bilingual Spiral and Studio, versioned disk persistence, seeded wallet reads and a reset button.
- [x] Demo-report — Completed the interactive catalog reporting lifecycle using the existing application UI and new demo-only handlers.
- [x] Demo-discovery — Completed the isolated Open Discovery lifecycle with photo intake, independent consent-gated publication, peer estimates and questions, contributor replies and final energy decisions.
- [x] Demo-wallet — Added persistent demo transfers with integer thousandths, exact recipient lookup, balance checks, single receipt on replay and bilingual counterparty history.
- [x] Demo-governance — Added seeded bilingual proposals and the local proposal lifecycle with private drafts, Founder publication, frozen linear, earned, equal and square-root weights, voting deadlines, results and implementation status.
- [x] Demo-studio — Added editable demo Currency Policy with versioning, conversion previews and confirmation, plus persistent catalog drafts, previews and publication.
- [x] Demo-account — Added an Account photo section using the existing report and Discovery histories, consent-filtered read-only profile cards, private persistent notifications, two staged Spiral photographs and explicit selector option contrast.
- [x] Demo-usability — Organized Founder controls into linked sections, widened the desktop workspace, improved bilingual text direction and localized the readable demo identity picker.
- [x] Demo-studio-complete — Connected scheduled Studio publication, cancellation and history, and versioned reusable catalog reward policies to the demo store.
- [x] Demo-discovery-advanced — Implemented Discovery promotion with exact sample matching, private inactive drafts and publication through the normal action editor.
- [x] Demo-walkthrough-ui — Added three-step guided editing to the existing advanced action designer, with bilingual step labels and accessible current-step feedback.
- [x] Demo-final-verification — Verified the simulated lifecycle through a repeatable loopback HTTP test with disposable on-disk legacy state, real JPEG bytes, rate pinning, Discovery promotion, transfer replay, corrections, vote snapshots, scheduled publication on restart and consent withdrawal.
- [x] Pilot-readiness — Added [docs/PILOT_READINESS.md](docs/PILOT_READINESS.md) covering the synthetic walkthrough, hosted gates, deferred scope and guarded upgrade from 0006 to 0050.

## P0 · Phase A security and preservation
- [x] A2-integrate — Integrated Claude’s 0036 recovery history, rotation limit, private notices and owner-only login replacement with matching SQL tests and release guards.
- [x] A2-recovery-audit — Claude completed 0036 retention, notices, bounded rotation and stricter owner replacement. Further recovery work stays with Claude including the client rotation-limit message.
- [x] A2-client — Integrated Claude’s bilingual rotation refusal message and browser test without replaying 0036.
- [x] A2-visibility — Isolated recovery codes in the account view with rotation confirmation, manual hiding, two-minute expiry and stale response protection.
- [x] D1-gestures — Added anchored two-finger zoom and pointer dragging to PhotoLayout and Spiral with independent grid and keyboard controls.
- [x] E1-publication — Separated publication from voting in Governance and 0035 and added vote closure audits.
- [x] C2-correction-ui — Added Founder reward history, exact decimal confirmation, paged receipts and bilingual wallet labels.
- [x] C2-correction — Added one audited downward adjustment per report reward in 0034.
- [x] C1-duplicates — Added same-version repeated measurement counts to Founder review with 0033 and Reports.tsx.
- [x] B2-limit-controls — Enabled bilingual daily and weekly limits with denial and inactive membership guidance.
- [x] B2-limits — Enforced optional daily and weekly per-member action caps in 0032.
- [x] B2-source-editor — Added a bilingual coefficient editor, formula selection and citations in estimates and report review.
- [x] B2-sources — Implemented server-side named coefficients and source citations in 0031.
- [x] G2-package — Fixed a name collision between the archive reader and SQL builder in ops/package.py.
- [x] G2-audit — Reconciled all 85 numbered rows against the current roadmap and retained the final independent documents in docs/proposals/audit.
- [x] R2 — Added a Windows owner guide, settings inventory, status query and separate fresh install bundle.
- [x] R3 — Restricted deploy.yml to manual dispatch on main with matching full commit input and repository approval variable.
- [x] R1 — Replaced separate 0006 upgrade steps with a single guarded transaction in the release ZIP.

- [x] A3-review — Integrated Claude’s privilege and direct-access tests, reconciled permissions through 0023, restricted identity sequences, guarded vote closure and added a read-only registration age summary. See docs/proposals/README.md.
- [x] A3-review2 — Integrated independent tests, enforced finite amounts and seeded missing voting policies in 0026.

- [x] A1 — Registration integrity (§§19–24, 74–75). Local tests cover retained identity, retry, session checks, validated applications and versioned consent. Hosted verification remains in A5.
- [x] A2 — Local recovery and abuse controls (§§20, 25–26, 36, 75). Owner reassignment tested in review.sql. See A5 for hosted rehearsal.
- [ ] A3-live — Inspect actual Supabase grants, provider withdrawal and default privileges during isolated setup.
- [x] A2-review19 — Reviewed Claude’s recovery draft and added permanent interruption procedures in AGENTS.md.
- [x] A2-assisted — Replaced on 2026-12-27 by a simpler design, migration 0059, branch feature/assisted-recovery. Verified locally and applied to JAwL-Test the same day. Live test passed. Earlier record: Reviewed and deferred by the Founder on 2026-12-23. Not in this release. v2 resolves the §26 Founder-visible token but has four reproduced defects. See docs/proposals/recovery-review-v2.md and wip/claude-recovery-v2-71cb376. v1 stays rejected (docs/proposals/recovery-review-19.md, WIP 9e02a95). No reservation.
- [ ] A2-live — Verify Turnstile, trusted proxy routing, backup factor and owner recovery on isolated Supabase alongside A5. Review residual post-CAPTCHA lockout and fallback quotas.
- [x] A3 — Migration 0009 enforces typed configuration, optimistic concurrency, version-linked audits and provider readiness on publication and rollback. Founder switches reflect setup.
- [x] A4 — Added populated migration, rollback and encrypted local restore checks plus docs/MIGRATIONS.md and backup guidance.
- [ ] A4-live — Configure off-site schedule and rehearse full Auth, DB and Storage recovery in isolation before accepting real data.

## P1 · Finish Phase A and founder independence
- [x] B1-preferences — Guests and members can persist language and theme locally and return to the current Founder defaults.
- [x] B2-reuse — Founder Studio can reuse the current action as an independently limited, initially disabled draft with a fresh ID and blank names.

- [x] A5 — Added reserved login protections, PKCE link cleanup, animated welcome, status refresh, decision history and bilingual browser fixtures.
- [ ] A5-live — Run SMOKE_TESTS.md in isolated Supabase, including confirmation email delivery controls, redirects, synthetic namespace trigger, both TOTP factors and stable Google linking.
- [x] A6 — Separated auth, member and founder screens with shared types and community ID. Migration 0011 adds registry metadata and policy references.
- [x] B1 — Added migration 0012 and Founder Studio drafts, history, validation, import/export, registration controls, bilingual blocks and branding preview.
- [x] B1-navigation — Migration 0020 and Studio control five bilingual tabs, visibility, order, icons, default screen and Spiral appearance. Verified publication, reactivation, history and preservation locally.
- [x] B1-review — Bilingual field comparison, version conflicts, validated history and audited restore. See §77 scenario 16 in docs/TESTING.md.
- [x] B1-content — Migration 0021, bilingual information sections, public footer, login and registration instructions, structured FAQ, dividers and internal links with validated destinations.
- [x] B1-appearance — Migration 0022 and bilingual presets for accent, mode, typography and text size. Preview contrast and narrow screen checks in Chromium.
- [x] B1-schedule — Added bilingual scheduled publication of saved Studio settings and content in 0050 with preview, UTC confirmation, cancellation, Founder MFA, revalidation and audited history.
- [ ] B1-extension — Complete §18 image, statistics and layout blocks, uploaded branding, accessibility review and optional statistics module. Verify remaining §77 Studio scenarios with D1.
- [x] B2 — Added versioned numeric action designer, visual expression trees, server validation and generated member estimates in migration 0013 and src/energy.
- [x] B2-templates — Added seven editable action templates, formula summaries, unit conversion examples and tests of coefficient and reward changes across versions.
- [x] B2-questions — Migration 0024 adds private bilingual report questions, numeric-only calculations and explicit gallery projection. Includes answer validation and review against pinned choices.
- [x] B2-catalog — Migration 0025 adds versioned bilingual categories, description, instructions and photo guidance, icon choices, ordering and a member filter.
- [x] B2-defaults — Versioned numeric defaults and editable member prefill.
- [x] B2-rounding — Use the same versioned rounding in estimates and approvals.
- [x] B2-units — Add alternate entry units for duration, distance and energy in generated fields.
- [x] B2-custom-units — Added bilingual alternative entry units and conversion factors to numeric fields in 0030, Designer, Reports and i18n.
- [x] B2-review — Added bilingual Studio help and shared readable formulas with pinned rate, cap and rounding in Reports.
- [x] B2-proof — Added versioned photo confirmations to submission and review in 0029, Designer, Guide, Reports and i18n.
- [x] B2-condition — Added 0046 for strict, inclusive and equality comparisons with two validated result expressions.
- [x] B2-conditional-ui — Connected bilingual visual comparisons and two result branches to Designer, protected coefficient references and rendered shared formula summaries.
- [x] B2-dimensions — Added automatic unit checks to Founder previews and new versions in 0047 with bilingual Designer feedback.
- [x] B2-policy — Added independent catalog reward versions in 0048 with MFA, exact preview confirmation, rounding and per-action, daily and weekly caps.
- [x] Global-rate — Implemented bilingual Currency Policy in 0049 with Founder MFA, preview, confirmation and immutable conversion versions pinned on both submission paths.
- [ ] B2-extension — Add custom unit algebra and explicit conversion factors, fixed and individually reviewed outcomes, scheduled changes and full §33–35 validation. Ensure no retroactive changes.

## Priority · Open Environmental Action Discovery and Community Energy Assessment

**Handover** Claude Code is sole owner since 2026-12-23. No other claims are open. Verified schema through 0066 locally and on JAwL-Test. Next free migration 0067, after checking remote claims. See PROGRESS.md for verification and exact next steps. WIP 53fe1b4 is superseded.

Approved 2026-12-18 in docs/DECISIONS.md. This is the implementation order for C1-extension and C1-audit custom actions, alongside B2, D1/D2 and F1. 0036 is complete. Codex integrated discovery foundations in **0037**. 0038 adds separate publication. 0039 adds community assessments. 0040 adds independent energy decisions. 0041 adds private promotion. 0042 covers discovery corrections. 0043–0044 enforce upload limits and proof verification, 0045 adds private discussion history and 0046 supports conditional results. Claim the next free migration number before extending the schema. Check GitHub before claiming work, avoid concurrent edits to the same files and never integrate research data without Founder approval.

- [x] OD0 — Record scope, dependencies and test gates. Original 85 numbered sections retained.
- [x] OD1 — Added the member Spiral discovery status contract in Spiral, i18n and docs/API.md with one photo per key and no placeholder amounts.
- [x] OD2 — Tested the isolated discovery submission foundation before migration integration.
- [x] OD2-integration — Integrated guarded migration 0037 for private discoveries, optional unverified measurements, separate withdrawal history and a shared proof registry.
- [x] OD2-client — Added bilingual opt-in discovery settings, a photo-plus-description form and private history with withdrawal.
- [x] OD3-publication — Added independent MFA photo decisions, private reasons, anonymous guest keys and pending member projections in 0038.
- [x] OD3-client — Added independent photo review with an inspection gate, contributor-visible reasons and separate private decisions.
- [x] OD3-quota — Added shared atomic daily proof upload limits in 0043 covering both pathways and unattached uploads.
- [x] OD3-controls — Connected shared daily upload controls to Founder Studio in Hebrew and English.
- [x] OD3-image — Added internal proofFingerprint to the photo Edge module with bounded JPEG decoding and SHA-256 over dimensions and decoded pixels.
- [x] OD3-gate — Required trusted proof receipts for both new submission paths in 0044.
- [x] OD3-verify — Wired authenticated verify-proof to both upload paths in Reports and updated the four-function upgrade sequence.
- [x] QA-current — Fixed mirrored thresholds, narrow metrics, control labels and CRLF workflow parsing after reproducing on d0c90f7.
- [x] QA-mfa — Added a bilingual explicit authenticator label, numeric direction and one-time-code hint in Founder.tsx and i18n.
- [ ] OD3 — Remaining work includes review of historical and near-duplicate images, granular participation settings and isolated PostgREST and Edge verification. Never expose raw submission text in the guest API.
- [x] OD4-assess — Added 0039 assessment permissions, scientific proposal validation, separate nonnumeric questions, notification settings and immutable history.
- [x] OD4-client — Added Founder participation controls, scientific estimate and information-request forms in the member photo viewer and a private contributor history.
- [x] OD4-dialogue — Added 0045 for private contributor answers, immutable linked revisions and audited Founder hide or restore.
- [x] OD4-interface — Added bilingual revision forms, contributor answers, MFA hide and restore controls and read-only history after decisions.
- [x] OD4 — Local coverage includes per-assessment moderation, explicit revision links and information replies. Hosted OD10 remains in OD7. Immutable submissions, questions and participation controls landed in 0039 and OD4-client.
- [x] OD5-energy — Added 0040 for versioned discovery terms and one immutable decision per discovery.
- [x] OD5-client — Connected Founder reward policy settings, source selection, manual calculation revisions, separate energy outcomes and exact confirmation.
- [x] OD5-correction — Extended Founder reward history and one-time downward corrections to discovery credits in 0042.
- [ ] OD5 — Remaining work includes near-duplicate screening, hosted wallet and aggregate reconciliation. Core decision and issuance are implemented in 0040 and OD5-client. Energy rejection does not unpublish.
- [x] OD6-promotion — Added guarded 0041 for private, audited promotion to a reproducible inactive draft.
- [x] OD6-client — Connected bilingual Designer to private approved calculations with manual mapping, required sources, exact preview and separate publication.
- [x] OD6 — Founder Studio promotion into an inactive action draft through Designer with validated formula tree, named coefficients, units, references and evidence rules. Exclude private identifiers and text. Require preview and explicit publication. Retain versioned origin without re-crediting.
- [x] OD7-restore — Extended postflight and the encrypted local restore comparison to private proof receipts and Storage revision binding.
- [ ] OD7 — Complete SMOKE_TESTS OD1–OD10, role and privilege diffs, concurrency, browser, no-code and catalog regressions, populated upgrade and backup restoration. Update release order for SQL, Storage and photo Edge, client, then optional activation. Obtain explicit approval before any hosted operation.

## P2 · Functional community release
- [x] C1-review — Added paged review, a private full-size proof dialog and explicit energy, reward and sharing confirmation with note guards.
- [x] E1-policy — Fixed voting policy publication by allowing only the seven RPC parameters and validating whole days and asymmetric percent limits.
- [x] D1-gallery — Added paged personal reports with status, consent, local date and exact category filtering against the original action version.

- [x] C1 — Added catalog reporting, private proof and consent, clarification, atomic approval, review quotes and ledger issuance. Seeded 11 optional provisional drafts separately.
- [ ] C1-extension — Custom actions, duplicate photo detection, image content validation, upload quotas, abandoned upload reconciliation, custom action notifications and full isolated Storage verification remain required.
- [x] C2 — Added exact-recipient transfers, private paged wallet, balance and savings totals, confirmation and receipt retry handling.
- [ ] C2-extension — Reconciliation of unresolved requests across devices and hosted verification of numeric precision and concurrent transfer retries.
- [x] D1 — Added Energy Spiral and grid, public totals, consent-checked feed, anonymous guest photo viewer and JPEG re-encoding Edge Function.
- [ ] D1-extension — Profiles, additional theme and layout options, physical gesture checks, upload abuse controls, physical PWA installation, scale testing and isolated photo delivery verification.
- [x] D2 — Added notifications, photo reports, safety and deletion requests, audited moderation and consent enforcement.
- [ ] D2-extension — Complete moderation categories, notifications for announcements and security events, request processing, privacy controls and member profiles. Confirm age and privacy requirements before launch.
- [x] E1 — Added proposal drafts and review, versioned governance settings, immutable weights, ballots, results and decision tracking.
- [ ] E1-extension — Draft quotas, source weights and closure scheduling, category and eligibility editor, multi-asset policy interfaces, proposal moderation and additional threshold, race and duplicate-account tests.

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

## Audit reconciliation

Claude’s [85-section inventory](docs/proposals/audit/spec-audit.md), [Founder matrix](docs/proposals/audit/founder-independence.md), [release review](docs/proposals/audit/release-review.md) and [handover](docs/proposals/audit/HANDOVER.md) are historical evidence. The final package supersedes the first two. Use this delta and the extension tasks above for current scope. Local coverage never clears a hosted gate.

- [x] R1 and §13 — 50e0b0c reproduced and guarded the upgrade, tests/migration_order.sh verifies rollback. Raw historical files must never be used individually for upgrades.
- [x] R2, R4, R6–R8 and §83 — 68d4e91 supplies owner instructions, traffic checks, secrets inventory, ops/status.sql, protected fresh install and acceptance checklist. Hosted execution remains under G2-extension.
- [x] R3 source — f1b990e and tests/deployment.test.mjs gate Pages. G2-extension must still verify environment restrictions and retire the old main workflow before approved integration.
- [ ] R5 and §§12,15,19–26,39,74–80 — A2–A5-live and G1-extension cover Auth, issued-token revocation, Storage restore, grants, providers, MFA, PWA, all 17 no-code scenarios, moderation history and sybil controls. The founder did **not** test issued-token revocation live. See PROGRESS for the 0006 evidence.
- [x] §§31–35 and 43 — 0026 protects finite amounts and seeds policies. 0027 defaults and 0028 rounding have tests/questions.sql coverage. cbb4a22 added built-in entry-unit selection. 0030 extends it with per-field custom units. See the duration browser test.
- [x] §§53,71 — 0017 notice_ledger enqueues incoming transfers. Studio has Reset branding and Spiral backgrounds. See tests/browser/auth.spec.ts for the preset reset. This leaves notification preferences and custom branding open.
- [ ] A2-extension — Founder-assisted recovery without exposing credentials, recovery settings and non-destructive orphan handling per §26 and docs/proposals. Keep the approved username linking limits.
- [ ] B1-audit — §§2–11,16–18,29,71. Add announcements, arbitrary accessible colours, uploaded logo, visibility controls and cross-device personal preferences. Verify module dependencies and manual guidance.
- [ ] B2-audit — §§31–35,40. Add typed formula choices, configurable review criteria, measurement type/method/status. Shared catalog reward policies landed in 0048. Preserve mandatory proof and Founder approval.
- [ ] C1-audit — §§32,40,75. Custom submissions with individual calculation and promotion to a reusable definition. Add cross-version and duplicate-image review and enforce abuse controls. 0034 adjusts only future earned weights.
- [ ] D1/D2-audit — §§27–28,50–54. Spiral filters, contributor links, public profiles with private defaults, profile/wallet/statistics privacy, notification preferences and personal account settings.
- [ ] E1-audit — §§45–48,79. Review requirements, source weights and rule versions. Preserve proposal snapshots.
- [ ] F1/F2-audit — §§37–39,60–70,72. Branch and asset availability, inactive roles, Connect directory, client and trust administration, versioned recognition rules, adapter proofs, event retries, governance participation and export verification. Keep §§55–59, real partnerships, production identity linking and money features inactive.
- [ ] G2-audit-final — §§81–85. Verify documentation against actual interfaces, hosted safeguards and all 15 success criteria. Produce the final delivery report only after acceptance. Single-Founder recovery and review remain operational dependencies.
