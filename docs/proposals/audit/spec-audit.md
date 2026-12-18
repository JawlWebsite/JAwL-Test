> Historical audit through 225721a. Read the [current reconciliation](../../../TASKS.md#audit-reconciliation) before using these findings. Historical instructions and counts are superseded.

# Specification completeness audit (SPEC.md sections 1-85)
Base 4524b6a, re-checked against 225721a (migrations to 0027). Deltas applied: 0026 finite amounts and seeded voting policies (my wallet/governance findings), 0027 numeric defaults; B2-rounding claimed, not done.
Classes: **F** fully implemented | **P** partially implemented | **M** missing | **U** implemented, not sufficiently tested | **D** explicitly deferred (spec or approved decision).
"Local" evidence = SQL stub, Node, mocked-Chromium tests. No hosted Supabase evidence exists except the owner's live Phase A tests on 0001-0006 (docs: SMOKE_TESTS / TASKS *-live items). F means implemented and covered by local tests; hosted verification is still open for all (blocker list in RELEASE_CANDIDATE.md).
Method: read code, migrations, tests and docs; grep checks; ran npm test (14), build, tests/run.sh (328 PASS), privileges, my independent review (71 PASS). Not run: browser, Deno, PWA (tooling).

## Part 1 - sections 1-42
| § | Requirement | Class | Evidence / gap |
|---|---|---|---|
| 1 | Vision, 1 JAwL = 1,000 J, no crypto/money | F | seeded rate 1000; assets.redeemable forced false |
| 2 | Ten principles | P | see 8-15; independence gaps in founder-independence.md |
| 3 | Scope: implement vs prepare | P | working: Energy, Core, Spiral, wallet, governance, Studio; Deposit/treasury/external inactive as required |
| 4 | Stack, GitHub Pages, PWA | F | React/Vite/TS/Supabase; manifest + scoped service worker tested (pwa.mjs); physical install unverified |
| 5 | Modules Core/Energy/Studio/Connect | P | code areas exist; Connect = contracts.ts + recognition.js only |
| 6 | Branch/community registry | F | 0011, registry.sql, extensibility.sql; Deposit not shown as service |
| 7 | Module structure + documented dependencies | P | src grouped by feature (auth, member, founder, energy, spiral, wallet, governance, configuration, integrations); logic lives in SQL; dependency doc thin |
| 8 | Founder independence | P | strong for content/nav/branding/actions; gaps listed in founder-independence.md |
| 9 | Configuration engine (30 items) | P | see founder-independence.md matrix |
| 10 | Config lifecycle | P | draft, publish, history, validation, confirm, audit, rollback, export/import all present; effective dates and scheduled publication missing (B1-extension) |
| 11 | Document no-code boundaries | P | stated only in SPEC.md; no Founder-facing statement in ADMIN_GUIDE/CONFIGURATION_GUIDE |
| 12 | Data survives updates | U | upgrade.sql (11 tables), preservation.sql; hosted upgrade 0006->0025 not rehearsed |
| 13 | Sequential migrations, versions, checks | F | 0001-0025, preflight/postflight/reconcile, MIGRATIONS.md; 0006 history reconciled (G2-history open) |
| 14 | Historical snapshots | F | immutable action_versions, voting_policies, vote_weights, config history; ledger policy_version |
| 15 | Update safety, exports, backups | U | docs and local encrypted restore done; off-site and Auth/Storage restore not rehearsed (A4-live) |
| 16 | Visual identity, RTL/LTR, themes | P | presets, contrast tests, RTL; light/dark is a Founder setting only (no user theme choice); accessibility review open |
| 17 | Public landing | P | public Spiral, totals, join/login, language toggle, guest-safe RPCs; no guest theme selection |
| 18 | Founder CMS | P | blocks: heading, paragraph, card, divider, FAQ, internal link, page button; image, statistics, layout sections missing; single mobile/desktop preview toggle; announcements page not found |
| 19 | Three registration methods + toggles | U | username live-tested by owner; email, Google written, provider-readiness guard, not live |
| 20 | Username-only registration | F | live-tested by owner; rate limit, Turnstile, reserved aliases |
| 21 | Email registration | U | implemented; SMTP/redirects unverified |
| 22 | Google registration | U | implemented; OAuth unverified |
| 23 | Identity linking | P | profile id stable; Google link implemented; username->email unsupported by decision; external linking prepared only |
| 24 | Membership approval + modes | F | five modes (owner-approved), invitations managed in Studio; modes.sql; owner live-tested approval/invites |
| 25 | Welcome experience | F | live-tested by owner; one-time |
| 26 | Password recovery | P | codes (hashed, single-use, rotate/revoke) + session revocation live-tested; email reset U; Founder-assisted member recovery missing (design in proposals) |
| 27 | Energy Spiral | P | layout, grid alternative, thumbnails, fullscreen, Founder style; date filter missing, category filter only in catalog; pinch/pointer gestures open (D1-extension) |
| 28 | Photo viewer | P | reporting present; contributor link needs profiles (missing); no likes/comments (correct) |
| 29 | Navigation registry | F | five tabs: rename, icon, order, hide, default, preview; optional statistics module not built |
| 30 | Action reporting | F | dynamic form, mandatory proof, consent, statuses, clarification reply |
| 31 | Seed actions + limits/evidence rules | P | 11 provisional drafts match SPEC numbers exactly; only per-report cap and field ranges; no daily limits/duplicate rules |
| 32 | Custom action reporting | M | no custom action code or tests (C1-extension) |
| 33 | No-code action builder | P | id, names, category, icon, description, instructions, order, published, fields, units, ranges, rate, cap, assumptions, versions; numeric defaults added (0027); missing unit selector, structured evidence rules, effective date, references; dropdown/text only as private questions |
| 34 | Formula builder | P | + - * / min max, tree, variables, constants, preview, backend validation, immutable versions; conditionals, fixed-reward and Founder-reviewed templates missing |
| 35 | Measurements vs rewards | P | boundary per report, no summing across boundaries; no metric table (type, method, verification status), no daily limits or reward-policy object; versioned rounding claimed (B2-rounding) and unfinished |
| 36 | Single Founder, bootstrap, MFA | F | live-tested by owner; self-reward = 0 (tested) |
| 37 | Roles | F | Member, Founder; future roles (Master) stored inactive by decision |
| 38 | Founder dashboard | F | counts, monthly, boundary, branches, versions behind MFA; service status basic |
| 39 | Membership management | U | approve/reject/suspend/reactivate present; activity and moderation history display not verified |
| 40 | Action/photo approval | P | exact reward, reason on override, atomic, idempotent, photo consent; duplicate-claim warnings missing; formula shown as raw JSON |
| 41 | Asset registry | F | registry.sql, extensibility.sql |
| 42 | Personal wallet | F | balances, earned, savings by boundary, pending, history, voting power |
| 43 | Ledger | P | append-only, atomic, idempotent; correction type exists with no authorized function (C2-extension); finite amounts now enforced (0026) |

## Part 2 - sections 44-85
| § | Requirement | Class | Evidence / gap |
|---|---|---|---|
| 44 | Transfers | F | exact recipient lookup, confirm, receipt, retries; races tested (my suite) |
| 45 | Proposals lifecycle | P | any active member proposes; clarify/reject/author status; no separate Published stage, publish opens voting |
| 46 | Weighted voting + snapshots | F | immutable weights, display fields, deadline; strong local tests |
| 47 | Governance editor | P | model, duration, quorum, threshold, vote changes, defaults match spec; categories, eligibility, review requirements missing |
| 48 | Multi-asset voting engine | P | asset id frozen; snapshot lacks per-source weights/rule versions; only JAwL Energy (as specified) |
| 49 | Implementation statuses | F | awaiting, planned, progress, implemented, cannot implement + reason; no auto-execution |
| 50 | Personal account | P | wallet, counts, notifications, deletion request; personal gallery filters, language/theme persistence, recovery/auth settings screen not complete |
| 51 | Public member profiles | M | no profile page or visibility setting (D1-extension) |
| 52 | Privacy controls | P | per-photo consent, guest consent, withdrawal, private bucket, no private PWA cache, client + server JPEG re-encode (EXIF); profile/stat/wallet visibility controls missing |
| 53 | Notifications | P | membership decisions, review, submission, voting, results exist; incoming transfer, announcements, security notices not found |
| 54 | Moderation | P | photo reports, safety requests, audited decisions, suspend; full category set and request processing open (D2-extension) |
| 55 | Future Deposit concept | D | inactive; extension points only |
| 56 | Deposit verification | D | not implemented by design |
| 57 | Deposit asset | D | redeemable forced false until reviewed migration |
| 58 | Retain/redeem/donate | D | no code, correct |
| 59 | Treasury | D | no code, correct |
| 60 | Interoperability design | P | contracts.ts, recognition.js, synthetic tests |
| 61 | Example external community | F | no assumption of partnership in docs |
| 62 | Integration levels 1-4 | P | levels 2-3 as synthetic contracts; directory UI missing; level 4 deferred by spec |
| 63 | Open API | P | API.md; no OpenAPI schema, no versioned REST endpoints (allowed: only required endpoints) |
| 64 | Event system | P | schema fields in contracts; no outbox, retries or delivery (F2-extension) |
| 65 | External provenance | P | synthetic provenance/duplicate tests only |
| 66 | Adapter interface | P | documented, one synthetic adapter |
| 67 | Trust policy | P | permission and revocation in synthetic test; no Studio settings |
| 68 | Identity linking consent | D | prepared only; requires proofs not built |
| 69 | Conversion rules interface | P | recognition.js; no versioned policy store |
| 70 | Connect admin section | M | no Founder UI for branches, partners, API clients |
| 71 | Branding editor | P | name, palette, accent, typography, mode, text size, preview; logo upload, arbitrary colours, spiral backgrounds, reset-to-default not found |
| 72 | Reports and exports | P | dashboard, monthly and boundary reports, CSV/JSON; growth, approval rates, governance participation, verified downloads open (F1-extension) |
| 73 | Audit logs | F | audit_log append-only, version-linked, no secrets (tests) |
| 74 | Backend authorization | F | RLS, definer functions, privilege snapshot, direct-access test; hosted grants unverified (A3-live) |
| 75 | Required protections | P | most covered by tests; upload quotas, image content validation, duplicate-claim handling, sybil controls open |
| 76 | Secrets handling | F | .gitignore, public vars only, rotation guide; hosted check pending |
| 77 | 17 no-code acceptance tests | U | every scenario has local evidence, but UI tests mock the backend; no hosted persistence proof |
| 78 | Data-preservation tests | F | upgrade.sql, preservation.sql (local) |
| 79 | Extensibility tests | P | second asset, mock integration; configurable cross-asset voting weights open |
| 80 | Functional tests | U | hosted auth/email/Google, PWA install, mobile, real Storage untested |
| 81 | Deliverables | F | source, migrations, functions, tests, workflow, manifest, fixtures; checksummed candidate package |
| 82 | 13 documents | F | all present; quality of ADMIN_GUIDE vs actual Studio unchecked |
| 83 | Beginner setup | P | SETUP.md covers test install (Windows); no non-programmer path for future updates (steps 16-17) |
| 84 | Phases + checklist | F | TASKS.md, PROGRESS.md |
| 85 | Final delivery report | M | planned at G2-extension |

## Totals
85 sections: F 26 | P 41 | M 4 | U 8 | D 6. Missing (M): 32, 51, 70, 85. Not-sufficiently-tested (U): 12, 15, 19, 21, 22, 39, 77, 80.
