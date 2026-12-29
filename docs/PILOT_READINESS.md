# JAwL private pilot readiness

**Historical assessment at [370be95](https://github.com/JawlWebsite/JAwL-Test/commit/370be95), schema 0050.** The current development candidate extends to 0066; use [the current release runbook](RELEASE_CANDIDATE.md) for any later rehearsal. Ready for a guided local walkthrough. **Hold invitations to a persistent pilot** until the checks below pass on an isolated installation. Leave the existing 0006 project intact. This assessment uses [SPEC §§1–85](SPEC.md), [Founder decisions](DECISIONS.md) and the [open roadmap](../TASKS.md). It does not certify production readiness.

## 1. What you can explore

| Role | Implemented workflow | Boundary |
|---|---|---|
| Founder | Sign in with MFA, review membership, configure registration and invitations, inspect dashboard and audit history. | Keep a single Founder and separate contributors. |
| Founder Studio | Edit bilingual pages, blocks, branding and navigation. Preview, save, publish or restore versions. Build action forms, evidence prompts, formulas, coefficients and references. Set reward limits and global Currency Policy. | Publication scheduling covers saved Studio settings and content. Currency changes require separate immediate confirmation. |
| Active member | Complete welcome, manage profile and sharing, submit catalog reports with private proof, answer questions, inspect wallet and transfer points. | Approval is required. Physical joules and points are separate. |
| Community and Founder | Submit a photo and description through Open Discovery, share with consent and approval, propose assessments, request details and moderate replies. Approve energy separately or leave a photo without an award. | Intake starts disabled. Unknown energy remains pending. Only Founder energy approval can issue points. |
| Members and guests | Browse the Spiral according to visibility. Members can propose and vote with frozen weights. Founder can review proposals and manage voting rules. | Guests should see only approved, consented public material. Votes are for rehearsal only. |

Implementation references include [Studio](../src/configuration/Studio.tsx), [energy workflows](../src/energy/), [wallet](../src/wallet/Wallet.tsx), [governance](../src/governance/Governance.tsx) and [database enforcement](../supabase/migrations/). The table describes implemented paths, not every requirement in those areas.

## 2. What has actually been verified

- **Hosted baseline.** The [Founder’s December 16–17 report](../PROGRESS.md) covers synthetic accounts through 0006 at f41ac94. Username registration and login, single-Founder initialization, TOTP, welcome, approvals, recovery codes, password reset, single-use invitations and Turnstile passed the reported flows. No comprehensive hosted authorization audit was performed.
- **Development baseline.** At 370be95 the recorded local checks include disposable PostgreSQL upgrade and concurrency tests, 37 mocked browser tests and eight Deno tests. No hosted result for 0007–0050 is established here.
- **Still to prove together.** Real Auth and issued-token behavior, API grants and RLS, Edge bundles, private Storage, photograph validation and withdrawal, approval and correction retries, pinned conversion, wallet reconciliation, voting snapshots and mobile operation. The 0050 worker ran locally against a simulated timer registry. Real pg_cron timing remains unverified.

## 3. What blocks an isolated pilot

A single-person local walkthrough needs none of these hosted changes. Before inviting testers, require an operator and reviewer to record a pass for each gate or keep the affected installation closed.

1. **Isolation and recovery (§§12–15, 78).** Confirm a separate project, restricted test site, synthetic identities and invented images. Demonstrate encrypted backup and separate restore of Auth, database and Storage. Compare file checksums, identity links, MFA login and protected history. Stop if the target or recovery point is uncertain.
2. **Access (§§19–26, 36–39).** Confirm one active Founder, MFA enforcement, closed or invitation-plus-approval intake, recovery and session revocation. Probe direct API access as guest, pending, suspended, active and Founder before and after MFA. Stop on any unauthorized read or write.
3. **Privacy and accounting (§§30–46, 52).** Require private proof storage, denied cross-account reads, independent publication and energy decisions, consent withdrawal, duplicate rejection and one ledger event per approved award. Verify limits, pending-rate preservation, transfer retries and frozen votes. Stop on disclosure, duplicate credit or reconciliation differences.
4. **Release evidence (§§77–80).** Run the [smoke matrix](../SMOKE_TESTS.md) on the approved target. Record revision, project alias, time, role, expected and actual results, failures and retest owner. Redact identifiers, credentials and proof links. Keep optional integrations off until separately verified.

## 4. What can wait

For a private, synthetic exercise only, defer uploaded branding, additional layouts and statistics, custom unit algebra beyond reviewed examples, expanded profile and notification controls, additional governance categories and multi-asset integrations. Restrict the catalog to reviewed formulas and manually screen similar images. Exact pixel checks cannot establish that two different photographs represent different actions.

Use immediate publishing until the timer passes B50. Keep email and Google disabled. Defer Founder-assisted recovery pending the [§26 decision](proposals/recovery-review-19.md), use existing recovery codes and never delete orphaned accounts. Keep real money, redemption and unapproved research data out of the pilot. These limits leave the [remaining requirements](../TASKS.md) open.

## 5. Try it yourself

### Today on Windows, without a Supabase account

Use a fresh folder, Git, Node 24 LTS and PowerShell. The following installs dependencies and a local Chromium browser. No project keys or .env file are needed. Leave port 4185 free.

```powershell
git clone --branch dev/reconciliation https://github.com/JawlWebsite/JAwL-Test.git JAwL-walkthrough
Set-Location JAwL-walkthrough
git switch --detach 370be95
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run test:browser -- --debug -g "founder saves, resumes and publishes a branded draft"
```

1. Playwright opens its Inspector and a controlled browser. Use **Step over** until the English Studio appears. Let the script enter Garden, select the earth palette and save. Pause before Publish. Compare the preview with the unchanged site heading and inspect the saved draft. You can interact with the browser while paused. Resume to watch publication or close Inspector to stop.
2. Repeat the last command with the quoted filter replaced by **active member sees welcome**. Step through the welcome and Spiral entry. Try **wallet retains transfer key** to watch a simulated lost receipt and retry. This wallet example uses the Founder fixture.
3. Keep the browser launched by the test. The [local configuration](../playwright.config.ts) and [fixtures](../tests/browser/auth.spec.ts) simulate sessions and responses within that test. No balances persist. Manual edits may invalidate the scripted assertions. Rerun to start fresh. A separate tab opened outside the test or a plain development server will lack those fixtures.

### After approval and isolation, with persistent synthetic data

1. Have the operator prepare a separate 0050 rehearsal using section 6. For a completely empty project only, use [SETUP](../SETUP.md) and initialize the Founder once. On a restored project use the existing synthetic Founder. Confirm the test URL and project reference before signing in.
2. Use separate browser profiles for Founder, member A, member B and a signed-out guest. With MFA, create two single-use invitations, select invitation plus approval, register invented usernames, approve both and complete welcome. Keep recovery codes private.
3. Follow the [Founder guide](ADMIN_GUIDE.md). Preview a bilingual title and publish it. Create one test action with a quantity field, a clearly labelled synthetic factor of 1,000 J per item and a cap above two points. Check the global rate is 1,000 J per JAwL. Publish the action. A reports two items with a unique synthetic JPEG. Approve once and expect 2,000 J and 2 JAwL. Confirm the private image is absent from guest view.
4. Enable Discovery and its reward and participation settings. A submits a different synthetic photo without joules. Consent to member sharing only. Approve publication, check pending status and no credit, let B propose a calculation and confirm the Founder alone can approve it. Verify one updated photo and one credit. Withdraw sharing and check access again.
5. Have A submit a proposal. Open voting, record the weight and vote. Transfer 1 JAwL from A to B. Check both histories and unchanged voting weight. Close intake, sign out and retain the test history for reconciliation.

## 6. Safest route from hosted 0006 to 0050

**Rehearse on a verified isolated restore first.** No hosted action is authorized by this document. Use the [owner checklist](OWNER_UPGRADE.md), [backup procedure](BACKUP.md) and [release runbook](RELEASE_CANDIDATE.md) together.

1. Confirm approval, target, revision and trusted checksums. Obtain the matching guarded SQL from a verified release handover. This assessment supplies no release archive. Preserve the previous client and functions. Freeze all writers, drain requests and retire the old register handler before changing SQL. Take the final encrypted backup and prove recovery separately.
2. On the isolated copy run ops/status.sql, ops/preflight_0006.sql and ops/reconcile.sql. Expect contiguous versions through 6 and the verified Founder fix. Record baseline totals and private object inventory. Investigate any mismatch.
3. Run **UPGRADE_FROM_0006.sql** once as one guarded transaction covering 0007–0050. The .txt manifest is only a list. Never replay 0006, run fresh-install SQL, bootstrap again, edit version records or split the transaction. After an interruption reconnect and inspect status before any retry.
4. Repeat status, run ops/postflight.sql and reconcile again. Require 1–50, intact guards, matching balances, history, identities and files. Review actual grants. Compare pending rewards and original rates. Keep timers paused through restore.
5. Before the matching client, update register, recover and photo with their documented signed-out gateway settings, then verify-proof, also with the gateway check off (see SECURITY.md). Verify shared modules, test origin, Turnstile, private bucket policies and denial paths. Build the client with only the isolated public variables. Follow the runbook for approval before deployment.
6. Run the gates above. Enable the optional [Studio timer](MIGRATIONS.md) only after separate approval and review of overdue entries. On failure keep traffic closed, preserve evidence and recover to a separate verified environment. A successful rehearsal does not authorize changing the original project.

## 7. Recommended order

1. Complete A4-live and the guarded restore rehearsal. Then A3-live, A2-live and A5-live for permissions, authentication and recovery.
2. Run G1/G2 hosted checks with the walkthrough above, especially OD3/OD5, B49 and B50. Fix any privacy or accounting failures before expanding access.
3. Gather Founder and member feedback on one full reporting cycle. Prioritize B1/B2 usability and validation gaps revealed by that exercise, then remaining member and governance work in [TASKS](../TASKS.md). Preserve the original §84 delivery scope.
