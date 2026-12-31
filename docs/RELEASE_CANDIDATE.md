# JAwL rehearsal candidate · migrations 0001–0068
For a synthetic test project see the [Windows owner checklist](OWNER_UPGRADE.md). For real data require a documented freeze plan for Auth, REST, RPC, Storage, Edge and scheduled workers. Verify blocked writes with controlled probes and drained requests in logs. There is no single hosted switch. Stop if any channel remains writable.


**For isolated acceptance only. Production release is on hold.** The release ZIP includes the source revision in REVISION, an ordered UPGRADE_FROM_0006.txt and SHA256SUMS. Verify the archive digest against the handover, extract into a new folder, then run `sha256sum -c SHA256SUMS` there. The source has no project credentials, database dump or deployable site configuration.

The candidate preserves the original specification and migrations 0001–0006. It includes registration and recovery fixes, Founder Studio, action definitions, proof and approval, wallet, Spiral, safety, governance, dashboard, adaptive presentation and the reviewed privileges and private questions. Consult [TASKS](../TASKS.md) for incomplete requirements. All hosted results need an environment, date, revision and evidence. Local verification cannot authorize release.

## 1. Approvals and preparation

1. Name the operator, reviewer, rollback contact, approved target and change window. Verify the project ref in the dashboard, connected database, Edge tooling and public frontend configuration separately. Stop if they disagree. Never infer a target from a previous CLI link. Use an isolated project and synthetic identities for rehearsal. A live backup, upgrade, secret or Edge change and website release each require explicit founder approval. A development commit grants none of these.
2. Run `sh tests/verify.sh` under the conditions in [TESTING](TESTING.md). Require the encrypted archive check, both database paths and privilege comparison. Review all permission differences. Check the 85 sections, decisions, remaining issues, deployed client, Edge versions and current grants against source. Review supported settings privately. The new validators can reject old unsupported settings. Prepare a reviewed compatible version without overwriting history.
3. Follow [BACKUP](BACKUP.md). Record verified restoration, asset-level reconciliation, recovery point and expected restoration time before any upgrade. Retain the previous frontend and Edge source, settings and database migration list. The old registration function has a deletion path and is excluded from rollback.
4. Run the full sequence first in an isolated rehearsal. Use [SMOKE_TESTS](../SMOKE_TESTS.md) with separate founder, member, other-community and guest sessions. Avoid moving production identities or photographs to development. Record exceptions and obtain fixes before requesting approval.

## 2. Freeze and verify a 0006 source

Pause all writes including existing tabs, direct clients, RPCs, uploads, jobs, Auth signup, registration and recovery. Enforce the pause at the relevant ingress or platform controls. A maintenance banner alone cannot stop existing sessions. Drain in-flight requests. Retire the old register handler before changing SQL. The tested boundary for JAwL-Test is in [MAINTENANCE](MAINTENANCE.md). If a reliable freeze is unavailable, stop. Take the final encrypted backup and record the exact recovery point.

Use an owner connection to the verified target. Scripts under ops are read-only. Run with stop-on-error and save redacted output to private change records. An example for a preconfigured, isolated libpq service follows.

```sh
psql -X -v ON_ERROR_STOP=1 'service=jawl_rehearsal' -f ops/preflight_0006.sql
psql -X -v ON_ERROR_STOP=1 'service=jawl_rehearsal' -f ops/reconcile.sql
psql -X -v ON_ERROR_STOP=1 'service=jawl_rehearsal' -f ops/snapshot_0006.sql
```

- Expect versions 1–5 from the files alone or 1–6 for a manually recorded fix as in JAwL-Test. Both require the same verified guard. The preflight checks the enabled founder guard and its function fingerprint, the initial founder, possible partial installations and a conflicting proof bucket. Investigate any mismatch. Never repair by inserting version numbers manually.
- Compare the existing 0001–0006 definitions, the reserved username domain, aliases, custom grants, policies, Auth trigger permissions, exposed schemas and extensions with the rehearsal. A clean preflight alone does not prove an exact schema match.
- Record counts, founder links, configuration versions, per-asset ledger and wallet totals and original audit rows. Reconciliation compares each individual balance with net ledger movements. Differences block the upgrade.
- An installation already past 0006 requires its own inventory of applied versions and definitions. Stop and prepare a separately tested upgrade from that exact state. A new empty test project follows [SETUP](../SETUP.md). Never rerun bootstrap, a seed or the fresh-install instructions on an existing project.

## 3. Apply the database changes in order

Run **UPGRADE_FROM_0006.sql** from the verified ZIP once. The text inventory and individual historical sources are for review only. Running them separately bypasses order protection. The generated file locks version history, repeats preflight, checks every predecessor and runs postflight before a single commit. Budget for locks across the full transaction. Never split or select part of it.

```sh
psql -X -v ON_ERROR_STOP=1 'service=jawl_rehearsal' -f UPGRADE_FROM_0006.sql
```

| Files | Expected changes and checks |
|---|---|
| 0007–0010 | 0007 verifies and records 6, then 7. Check sessions, consent, rate limits, provider readiness and internal alias guards. Confirm permitted Auth triggers before reopening signup. |
| 0011–0013 | Verify branch metadata, draft history and numeric evaluator. Preserve original published settings. |
| 0014–0017 | Check private jawl-proof bucket, object policies, report review and issuance, wallet reads, gallery visibility, notifications and safety. Never repurpose a conflicting bucket. |
| 0018–0019 | Check policy versions, frozen ballots, MFA dashboard and audit reads. |
| 0020–0022 | Check optional navigation, content and appearance validators against old publications. Use the matching new client before publishing new block types. |
| 0023 | Verify closed direct sequence access, scope of vote closure and MFA-only registration counts. |
| 0024–0025 | Require private answer validation and the numeric-only gallery projection. Confirm pinned guidance and all previous versions. Never restore a gallery that exposes all report inputs. |
| 0026 | Stop on a non-finite amount or balance. Preserve the source and investigate privately. Verify existing policies are unchanged and each community has a policy. |
| 0027 | Verify numeric defaults can be overridden. Missing inputs must fail even with a default. |
| 0028 | Verify estimates, exact approval and overrides use the pinned rounding. Compare both policies and historical rewards. |
| 0029 | Confirm photo checks survive clarification and changing the definition. Require a compatible report client before publishing new checks. |
| 0030 | Test a bilingual alternative unit, verify its factor and confirm stored quantities remain in the formula unit. |
| 0031 | Require the matching designer before using named coefficients. Verify source references, unit labels and the original calculation across a coefficient revision. |
| 0032 | Race two approvals against one allowance. Confirm one credit, the other report pending, and no partial reward. Verify a second member is independent. |
| 0033 | Verify report_matches is restricted to the active Founder with MFA. Compare pending, rejected and different measurements. |
| 0034 | Check exact ledger-linked correction, member notification, net earned totals, original approval and unchanged historical votes. Verify MFA and grant inventory. |
| 0035 | Publish first and verify active-member visibility without ballots. Open separately to capture weights. Check the final audit entry. |
| 0036 | Confirm prior codes stay with a used timestamp after rotation, that only the owner role can run the founder replacement, and that old and new sessions are revoked. Check the recovery notices appear only to the account owner. |
| 0037 | Verify one proof claim per historical report without changes to the original. Discovery starts disabled. Compare six new authenticated grants and the private Storage read policy. Rehearse OD1 with synthetic uploads only. Keep disabled through publication and assessment verification. |
| 0038 | Confirm existing safety targets resolve via proof_claims. Verify OD2 and race withdrawal against a photo read. Use the matched photo function with its two visibility checks. Keep discovery intake off outside controlled rehearsal. |
| 0039 | Test OD3 with participation off, questions alone, estimates enabled and notices on and off. Check immutable originals, quota races, no balance effect and withdrawal denial. |
| 0040 | Verify discovery terms are absent until configured. Test OD4 and OD5, race approvals, compare the frozen measurements, policy and ledger, confirm a private discovery stays private and unmeasured publication remains visible. |
| 0041 | Run OD6 with an approved discovery. Check that wrong samples fail and exact retries leave one private link, one inactive draft and no additional credit. |
| 0042 | Repeat OD5 with simultaneous downward corrections. Confirm one debit and audit at the original policy, unchanged physical totals and balances reconciled to ledger. Run postflight again. |
| 0043 | Confirm restrictive Storage insert policy, private quota schema outside exposed schemas and one remaining slot under concurrent attempts. Run OD8. |
| 0044 | Require storage.objects id and version columns. New submissions fail closed until verify-proof and the matching client are installed. Run OD9 before opening writes. |
| 0045 | Keep jawl_assessment_private outside exposed schemas. Test OD10, including RLS on embedded history and source exclusion. |
| 0046 | Install matching Designer and member client before publishing any threshold formula. Test B46 and compare previous reward snapshots. |
| 0047 | Run B47. Verify legacy estimates and approvals still use their pinned versions. No new API grants. |
| 0048 | Run B48. Check MFA-only history, snapshot consistency, published action terms and unchanged ledger and governance records. No Edge update specific to this migration. |
| 0049 | Compare saved pending terms, currency seed and snapshots. Run B49 before reopening writes. Replace Studio with the matching client. No new Edge Function change. |
| 0050 | Verify empty queue on upgrade and owner-only worker. After postflight, separately authorize optional timer setup per MIGRATIONS.md. Run B50. No Edge changes. |
| 0051 | Verify private search quotas, bounded active peer results and explicit wallet selection. Run C3a. Update the wallet client before reopening transfers. No Edge changes. |
| 0052 | Function settings only. Verify the Security Advisor no longer reports function_search_path_mutable for JAwL functions. No row, grant, client or Edge changes. |
| 0053 | Required before register is deployed. The reserved-name guard on auth.users now runs at commit. Register a synthetic member through real Auth and check that a reserved name without the community is refused. |
| 0054 | Founder transfers need the authenticator. Check one refusal before the code and one transfer after it. Member transfers are unchanged. |
| 0055 | Forum. Start a topic, reply, report and hide it. A guest and another community see nothing. Publish a rule change and restore the earlier one. |
| 0056 | Knowledge library. Suggest and approve an item. Fill a workshop, join the line, cancel and check that the first in line gets the seat. Meeting details stay hidden from anyone not registered. |
| 0057 | Reuse store. Offer an object with a photo, confirm receipt, lend it, let a second member join the line and confirm the return. Another member sees the photo but not who holds the object. A guest and another community cannot load the photo. |
| 0058 | Author note. Approve an item with a note. Its author sees the note and a notice. Another member sees the item without the note. |
| 0059 | Recovery help. A member without codes sees the reminder. A request code cannot be used before approval. After approval the member sets a new password in the same browser, and the old password and sessions stop working. |
| 0060 | Studio choices. The Founder changes the points name, moves the menu and uploads a picture, then publishes. A guest sees all three. A guest and a member cannot save a picture or read an unpublished one. Balances and history are unchanged. Restoring the earlier version restores its name, menu and logo |
| 0061 | Trust permissions. Without one, a report waits as before. With approval and points, a report on an action with a daily or weekly limit is approved and credited once. The same report again, a report over the limit and one without a permission wait. With approval alone the points wait for the Founder. Without consent no photo is published. Removing a permission or suspending the member applies to the next report, and earlier credits stay |
| 0062 | Founder credit. The Founder credits an active member once for a published action, with and without a photo. A member, a Founder without the code, the Founder as recipient, a wrong sum, a similar report and a reached limit are refused. The member is told, sees who reported and may open the photo. No one else can. |
| 0063 | Short report. A report without a quantity shows no saving and no points and cannot be approved. The Founder enters the quantity, sees the calculated sum and approves it once. The limits hold. |
| 0064 | Credit photo. A member sees the photo of a credit in the Spiral without a name. A guest does not. After the credited member agrees the name appears, and removing the photo keeps the points. |
| 0065 | Simple forms. A member sends a proposal with a title only. The Founder corrects the quantity of a pending report that already has one, sees the new sum and approves it once. After the decision a correction is refused. |
| 0066 | Fixed reward. The Founder publishes one jAwL for each approved report and a daily limit. A new report shows its energy and one jAwL and is paid one. A report sent before keeps its sum. The report after the limit is refused with an explanation. |
| 0067 | A transfer needs a reason or a photo. A shared photo reaches the Spiral only after the Founder approves, for members, without names. A transfer above the balance waits and is paid by the next credit or by another member. |
| 0068 | A transfer names the action its jAwLs were earned by, for both sides. Balances are unchanged and equal the parts. |

After the single commit, run `ops/postflight.sql` and repeat `ops/reconcile.sql` and `ops/snapshot_0006.sql` using the same command pattern. Then run `ops/additions.sql` once. Require versions 1–54, intact guards, private bucket policy, a clean ledger and identical pre/post reconciliation output before reopening. Compare protected history and Storage inventory separately. Review the grant inventory from `tests/privileges_snapshot.sql` under an owner connection in the authorized rehearsal. Separate provider-managed objects from JAwL objects. Inspect all differences, default ACLs, RLS, column grants, sequences and actual API responses. Never run fixture or mutation scripts against a hosted database.

## 4. Update Edge Functions before the client

Keep traffic paused. Deploy in the [reopening order](MAINTENANCE.md#4-reopen-in-this-order), with register last. Use the exact package revision for all four functions and shared modules. Verify the installed Supabase CLI supports the flags and check the **isolated** project ref again. Provision secrets through a protected secret manager. Supabase supplies SUPABASE_URL and the keys in the Edge runtime; see [New Supabase keys](SECURITY.md#new-supabase-keys). Set ALLOWED_ORIGIN to the exact site origin without path or trailing slash and TURNSTILE_SECRET to the matching site secret. If a verified proxy is used, set a private JAWL_PROXY_KEY of at least 32 characters and have that proxy overwrite both trusted headers. Otherwise verify the shared fallback limits. Never trust a browser-supplied IP.

```sh
npx supabase functions deploy recover  --project-ref "$REHEARSAL_REF" --no-verify-jwt
npx supabase functions deploy photo    --project-ref "$REHEARSAL_REF" --no-verify-jwt
npx supabase functions deploy verify-proof --project-ref "$REHEARSAL_REF" --no-verify-jwt
# Last, after the Data API and client checks
npx supabase functions deploy register --project-ref "$REHEARSAL_REF" --no-verify-jwt
```

verify-proof checks the login itself. Test a valid session and reject anonymous access before reopening submissions. The access table and limits are in [SECURITY](SECURITY.md#edge-function-access). Register, recover and photo serve signed-out users. Registration and recovery validate Turnstile and apply quotas. Photo checks the calling identity and visibility both before and after processing, with privileged lookup isolated from the caller. Verify that the deployed bundles include register/request.js, register/serve.ts, the handlers, the shared community ID and photo renderer. Check origins, OPTIONS, failure behavior, revocation and no-store responses. Keep email and Google disabled until the namespace, provider redirects, mail routing and readiness checks pass. Never enable public signup on the strength of a Studio setting alone.

## 5. Build and acceptance

1. Set only the three public build variables named in .env.example for the intended target. Build from a clean checkout with `npm ci` and `npm run build`. Confirm the expected origin, repository path, public key and Turnstile site key. Never publish a build produced by the mock suite.
2. Test the matched frontend in isolation, including cached clients, redirects, sign-out and mobile installation. Complete every applicable smoke case and reconcile again. Redact test evidence. Require review of [TESTING](TESTING.md) and remaining TASKS, an approved backup plan and a separate founder release decision before any live operation.
3. After an authorized deployment only, verify read-only status first. Restrict write tests to the specifically approved environment and synthetic accounts. Reopen traffic gradually. Monitor Auth failures, Edge status, rate limits, approval replay, ledger discrepancies, stale registration counts and photo denials. Assign an operator for follow-up.

## Stop and recovery

On any error keep writes closed. Record the failing file, last committed version, time and sanitized error. Verify transaction state in a fresh connection before retry. Do not rerun a committed file. No reset, destructive down migration or account deletion. Prefer a reviewed additive correction. For settings, restore a compatible earlier version through Studio. This appends a publication and preserves history. Do not reconnect an incompatible frontend or legacy Edge handler.

If restoration becomes necessary, validate the encrypted copy in a separate authorized recovery target. Reconcile later writes, identity mappings, consent withdrawals, object bytes and all ledger and voting history before requesting a founder-approved switch. Keep the original target intact. Document the incident and repeat all affected checks.

## Release blockers

Hosted Auth, Storage, real grants, CAPTCHA and proxy checks, provider delivery, actual Edge bundles, physical installation and off-site recovery need evidence for this revision. Hosted quota verification, historical duplicate review, action evidence policies, additional form and calculation capabilities, remaining Studio controls and other open roadmap items still require development. The optional recovery proposal cannot expose tokens to a founder. There is no orphan deletion procedure in this package.

## Pages release gate

The workflow on main at f41ac94 still auto-deploys. Before any separately approved integration, the repository owner should disable the old workflow in Actions and restrict Settings → Environments → github-pages to main only, with founder review where available. Protect main against unreviewed changes. Confirm these controls separately. Repository changes cannot enforce hosted environment settings or protect an older workflow.

Only after approval, integration and verification of SQL and Edge handlers, check the workflow on main has only workflow_dispatch. Enable the reviewed workflow. Set the repository Actions variable JAWL_APPROVED_SHA to the founder-approved 40-character main commit. Use Actions → deploy.yml → Run workflow, choose main and enter the same SHA. A missing or different value skips deployment. Check the deployed revision, remove the approval variable and complete the smoke plan. The SHA check prevents mistakes. Access controls and founder review enforce authority.
