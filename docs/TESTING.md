# Local verification and acceptance record

Use Python 3, Node 22.12+ or 24, a non-root user, PostgreSQL server/client tools on PATH, GnuPG, Deno 2 and Chromium. Follow AGENTS.md. Never use real users, live credentials, an existing cluster or the Pages workflow. To obtain the Playwright browser locally use `npx playwright install chromium` or set CHROMIUM_PATH. The browser suite mocks network services on port 4185.

```bash
npm ci
npm test
npm run build
npm run test:pwa
sh tests/run.sh
sh tests/migration_order.sh
sh tests/independent_review.sh
sh tests/privileges.sh
sh tests/reconciliation.sh
npm run test:browser
deno check --node-modules-dir=none --no-lock supabase/functions/{register,recover,photo,verify-proof}/index.ts
deno test --node-modules-dir=none --no-lock tests/photo.test.ts
```

The combined local and CI entry point is `sh tests/verify.sh`. The privilege runner uses a separate empty cluster with deliberately broad default grants. Never regenerate the snapshot automatically. Inspect each object, role and permission, add denials and record the rationale in [the comparison](proposals/README.md). The direct access test expects a protected fixture in each of twelve tables and runs as members and founders without MFA.

## Acceptance status

Local evidence is scoped to the files below. A browser mock verifies UI behavior independently from SQL. A SQL stub does not exercise hosted Auth, PostgREST joins, real Storage or gateway permissions. PASS line counts include repeated upgrade fixtures and expected denials. Legacy fails() accepts any exception, so verify the error reason when adding or reviewing tests.

| §77 founder scenario | Current evidence and remaining checks |
|---|---|
| 1 Landing text | Chromium checks published bilingual introduction, reordered blocks, link destinations and instructions in a separate guest context. See pages.sql for validation. |
| 2 Welcome | Chromium checks edited welcome preview and published payload, plus an independent member welcome with a configured heading. |
| 3 Branding | Chromium publishes name, palette, leaf mark, accent, dark theme, serif and extra large text. Preview checks body, heading and selected tab contrast at 4.5:1 or higher across 18 combinations of mode, palette and accent. Checks page width in both languages at 360px. Physical devices, assistive technology and uploaded marks remain open. |
| 4 Tab order | Chromium renames Report in both languages, moves it first, selects it as home and checks after publish. navigation.sql checks published order. |
| 5 Module visibility | Chromium hides and reactivates Wallet across reloads. navigation.sql rejects hidden home and account. |
| 6 Field and unit | Browser action builder exercises two units and all three question kinds through a synthetic upload and mocked review. questions.sql verifies input denials, historic labels, credit and gallery privacy. |
| 7 Coefficient | Chromium starts from a template, edits a coefficient and repeats the preview. templates.sql verifies both versions. |
| 8 New action | Browser fixture creates one, SQL checks version publication. |
| 9 Multivariable expression | Browser and SQL cover two fields. templates.sql loads the same seven examples as Studio and checks expected joules, three-variable power, unit conversion, negative savings rejection and member estimate parity. |
| 10 Test and publish | Browser requires preview. SQL checks estimate parity. |
| 11 Reward conversion | Chromium and templates.sql change joules per JAwL on the next version. preservation.sql checks historical retention. |
| 12 Governance | voting.sql and preservation.sql change policy. Browser checks opening and weight display. |
| 13 Registration | modes.sql checks five modes and invitations. Verify actual provider controls. |
| 14 Bilingual FAQ | Chromium checks a bilingual FAQ entry as a guest, including literal markup. pages.sql checks publication, invalid targets, incomplete translations and rollback. |
| 15 Spiral style | Chromium previews and publishes grid, spacing, background and thumbnail size and checks Spiral zoom. navigation.sql checks validation and rollback. |
| 16 Restore | Chromium checks field comparisons, edited copies, rollback and export after a version conflict. navigation.sql checks source and publication versions in the audit log, stale writes and draft rejection. |
| 17 Unauthorized settings | security.sql, review.sql, config.sql and studio.sql exercise access controls. |

## Other mandatory suites

- §78. tests/upgrade.sql compares 11 populated tables across 0006 to HEAD. tests/prepare_approval.sql and preservation.sql use synthetic identities, proof metadata, ledger activity and an open ballot. Ten simultaneous approvals produce one credit. Reordered navigation, configuration rollback, action retirement, formula changes, new voting settings and an additive column preserve captured records. Encrypted PostgreSQL dump restoration compares every synthetic table fingerprint and checks ledger reconciliation. The read-only 0006 preflight must refuse repeated upgrade. Actual Storage bytes, Auth restoration and hosted upgrade rehearsal remain open.
- §79. extensibility.sql checks a second asset with independent balance, transfer rules and provenance. connect.test.mjs checks authorization, validation, replay, provenance and revocation. Configurable cross-asset governance and persistent delivery remain open.
- §80. Browser checks cover expired links, registration consent, first welcome, Studio publishing, action designer, wallet retry, anonymous gallery and proposal review. Edge tests cover synthetic JPEG processing, authorization before download, mid-request withdrawal, cache and CORS headers and mocked registration and recovery. Database tests exercise SQL authorization and business invariants. Run SMOKE_TESTS.md with isolated services and verify real end-to-end reporting, withdrawal, storage denial, login provider, accessibility, moderation and PWA installation coverage. Do not mark hosted checks passed from fixture evidence.

Run sh tests/independent_review.sh for the independent calculation, wallet, issuance and governance regression suite against a disposable local cluster. Included in tests/verify.sh. The final six checks cover races and ledger reconciliation.

### Isolated discovery rehearsal

Run `sh tests/discovery.sh` as a non-root user with PostgreSQL binaries on PATH. It upgrades a populated 0036 database and verifies proof backfill, then tests the entire current chain in a second database in the same disposable cluster. The suite checks privilege differences, session and role denial, direct writes, private Storage access, catalog compatibility, proof reuse, quota contention and replay. The synthetic Storage metadata does not validate real image contents.

### Founder walkthrough through the actual demo

Run `node --test demo/*.test.mjs` from the repository with Playwright Chromium installed, or set `CHROMIUM_PATH` to the system Chromium. The combined verifier includes this command. The HTTP lifecycle runs on port 4186 and the browser walkthrough uses 4187. Each creates and removes its own disposable state directory. Neither uses the owner's active demo file. The browser test exercises the real SDK, file picker, image processing and demo adapter without route mocks.

The schema-1 fixture in `demo/fixtures/studio-34ec301.json` was saved by opening the actual 34ec301 Studio as Noa, selecting Workshop LED, entering a daily cap of 50, calculating and publishing version 2. It retains the original version 1 and original currency. The test adds a separate two-input action from `tests/actions.sql`, two assessment sources and synthetic old upload receipts. Keep the fixture frozen so a seed or adapter change cannot erase the compatibility case.
