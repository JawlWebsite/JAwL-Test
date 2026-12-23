# Hosted acceptance and live smoke plan

**No hosted passes are claimed for this candidate.** Prior activity is recorded separately in [PROGRESS](PROGRESS.md). Run the full plan on an authorized, isolated Supabase installation and matched HTTPS client with synthetic data. Never use real accounts, transactions or evidence. Obtain explicit founder approval for any live access or deployment. Follow [the release procedure](docs/RELEASE_CANDIDATE.md).

## Evidence and stop conditions

Record UTC time, environment label, source SHA, database versions, Edge revisions, browser/device, operator, expected result, observed result, PASS / FAIL / BLOCKED / NOT RUN and redacted evidence for each ID. Do not attach keys, tokens, challenge responses, recovery codes, MFA secrets, user identifiers or proof photos. A disabled provider is untested. Record retest dates separately.

Use separate browser profiles for a guest, founder before and after MFA, two active members, a pending member, a suspended member and a founder in another community. Prepare synthetic records in the isolated installation only. Check actual network responses as well as the UI. Stop on any unintended identity, role, credit, privacy, access or historical change. Keep writes paused, preserve sanitized evidence and follow the recovery procedure.

## Environment and upgrade

| ID | Exercise and expected result |
|---|---|
| U1 | Verify target, revision, hashes, project origin and three public build settings. Confirm that no privileged key appears in client files, logs, the service worker or exports. |
| U2 | Restore an authorized encrypted backup to a separate recovery environment. Compare file inventory, object checksums, logins, role assignments, published configuration, audit history and per-asset balances. |
| U3 | Rehearse a populated 0006 upgrade through 0051. Preflight accepts the verified guard with or without the version 6 row, rejects a repeated upgrade and stops on unexpected structure. Compare before and after totals and each populated history. |
| U4 | Verify versions 1–51 are recorded in sequence, both founder and Auth triggers, RLS, target-specific grants, provider flags, storage policies and the PostgREST schema cache. Compare role grants including sequences against the reviewed snapshot. |
| U5 | Confirm register, recover, photo and verify-proof revisions and allowed origin. verify-proof keeps gateway JWT verification on and rejects anonymous calls. OPTIONS works for the approved site. Invalid input, unsupported methods, oversized requests and failed challenges produce safe failures. Observe no sensitive logs. |

## Sign-in, membership and recovery

| ID | Exercise and expected result |
|---|---|
| A1 | Username signup requires both consents and current version. Wrong or expired Turnstile and stale terms produce no membership. Retry an interrupted profile step with the same identity. Exactly one profile and application remain. |
| A2 | Approval mode starts pending. Verify the restricted pending screen, founder approval, reason history, refresh and one-time welcome after first access. Reopen, reject and suspend separate synthetic applications and verify denied operations. |
| A3 | Exercise approval, open, closed, invitation with approval and automatic invitation modes. Check per-invitation override, expiry, exhaustion, revocation and concurrent last use. Existing login survives disabling new signup. |
| A4 | Verify wrong password, sign-out, expired links, revoked and missing sessions, cross-session identity mismatch and a fresh sign-in. Retained tokens cannot access private data or complete registration after revocation. |
| A5 | Founder without MFA cannot read protected lists, audit, invitation details, proof or settings history. Verify two TOTP factors independently and recovery using the backup factor. Rehearse the owner-only lost-account path on disposable identities. The existing profile, history and balance remain intact and old sessions are invalid. |
| A6 | Generate codes once, rotate and revoke, then redeem one in a second profile. Verify old password failure, new password success, old session denial, replay failure and one winner on simultaneous redemption. Test ambiguous responses and retry limits with synthetic accounts. |
| A6a | Generate synthetic codes, hide them, leave Account with generation pending, background the app and return. Check no codes reappear. Verify revocation and fresh login separately. |
| A6b | Create codes twice then revoke. Expect three notices visible only to that owner. Test the rotation limit and continued revocation. Verify used timestamps remain in recovery_codes. |
| A6c | Redeem once, verify the single redemption notice, password change and session revocation separately. Deny reuse. In a separate disposable owner rehearsal reject missing reasons, linked profiles and reserved aliases before checking replacement with a new identity. Check both sessions end and fresh MFA works. |
| A7 | Verify per-username and trusted proxy limits after successful CAPTCHA. A sixth recovery request for one username in the same hour must be limited. Confirm untrusted headers cannot select the IP bucket. Check shared fallback behavior separately. |
| A8 | Confirm only MFA founders see the scoped incomplete signup counts over one hour and over 30 days. Verify a resumed account leaves the count. Never delete accounts. No founder-assisted bearer credential is exposed. |
| A9 | Before optional provider activation verify internal aliases are reserved and cannot receive mail. In isolation test email confirmation, reset, expired PKCE links, Google sign-in and linking to an existing profile. Check redirects, provider withdrawal and retained wallet identity. |

## Studio, reporting and governance

| ID | Exercise and expected result |
|---|---|
| B1 | Publish bilingual text, FAQ, welcome, mark, palette, typography and display mode. Compare guest, member, mobile and desktop views in Hebrew RTL and English LTR. Verify screen reader labels, visible keyboard focus, large text and contrast. |
| B1a | Set community defaults and open a clean guest browser. Switch language and theme, reload, sign in and check the same choices. Reset and verify current Founder defaults, RTL and LTR, mobile layout and preview isolation. |
| B2 | Rename, reorder, hide and restore tabs. Change default screen and gallery settings. Verify Account and founder access, reload persistence, anonymous guest Spiral and unchanged database authorization. |
| B3 | Save and resume a private draft. Try a stale editor, invalid import and unsupported options. Verify a validated export, version comparison, restoration, version-linked audit and preservation of history. Ordinary members cannot publish or read drafts. |
| B4 | Build an action from a template and a blank definition. Edit label, units, range, coefficient and cap. Test known inputs, invalid units, negative output, overflow and division by zero. Estimates must match server evaluation. |
| B5 | Add bilingual category, icon, display order, instructions, proof requirements, private text, required checkbox and dropdown. Confirm member filtering and mandatory answers. Change a choice after submission. The original report shows its original label and guidance. |
| B6 | Set a default of 2 and submit a different value. At 1,000 J per JAwL, preview 1,234.8 J with rounding down. Expect 1.234 JAwL. Publish nearest rounding, expect 1.235 on new reports and 1.234 on approval of the earlier report. Compare physical joules and ledger history. |
| B7 | Try the power × hours template. Enter 0.075 kW and 90 min. Expect 75 W and 1.5 h, 405,000 J and 405 JAwL with the initial rate and sufficient cap. Switch display units, edit a quantity and confirm a new preview is required. Repeat on the report form. |
| B8 | Require visible activity and quantity. Confirm a missing check prevents submission, changing photos clears both confirmations, and clarification retains the original checks even after publication changes. Verify neither the answers nor consent are exposed to guests. |
| B9 | Add a custom Pair entry unit with factor 2 to a count field. Verify that 3 pairs store 6 items, editing the unit requires preview, and an older report still shows its original factor. Check both languages. |
| B10 | Create named Car and Bus coefficients of 2,000,000 and 800,000 J/km with sources. At 10 km verify 12 MJ. Submit, revise Bus to 900,000 and confirm 11 MJ for new reports and 12 MJ with the original citations during approval. |
| B11 | Set daily and weekly caps. Submit two claims exceeding the combined allowance, verify refusal and intact pending state. Check UTC boundaries, newer versions and simultaneous approvals. |
| B12 | Submit equal measurements twice under one version within 24 hours. Check the Founder warning, then reject one. Check the count clears. Test a different member and deny direct calls without MFA. |
| B13 | Copy a saved action with citations and limits. Check cancellation, fresh names, initially disabled state and a new preview. Save the draft and check original reports and limits are unchanged. |
| C1 | Upload a synthetic photo with sharing off. Check contributor and MFA reviewer access, contributor display name via PostgREST and direct denial for other users. Check malformed, oversized and unsupported payloads and verify the private bucket. Do not enable public sharing until upload safety and abuse checks are resolved. |
| C1a | Page past 24 pending claims, inspect proof, enlarge and close with Escape. Confirm a fresh authenticated request on reopen, denial for another account, no signed URL and no image cached. Test invalid JPEG, permission withdrawal, override notes and confirmation audience. |
| C2 | Exercise clarification, reply, rejection, correction with reason and approval with exact quote. Verify one reward under concurrent approval and none for founder self-reporting. A report with consent off cannot be published. |
| C2a | In isolation reduce a mistaken credit with a reason. Confirm exact debit, one correction and audit record across retries, unchanged original approval and previous voting snapshot. Check net earned on a new vote. Reject insufficient funds, stale amounts, increases and non-Founder or missing MFA requests. |
| C3 | Verify private wallet history, pending estimates, separate assets, per-boundary savings and balances against ledger. Test wrong recipient, self-transfer, excessive precision, insufficient funds, disabled branch, parallel sends and retry after a lost receipt. Each successful request ID has one ledger event. |
| C3a | Search by three or more characters of a display name or username. Expect at most five active peers from the same community, no self, private profile fields or cross-community matches. Select one result explicitly before entering an amount. Test short input, literal wildcard characters, the server search limit and a second session. Confirm the selected username, then transfer once; retry must use the same request ID and preserve one ledger event. |
| D1 | Use separate photo approval and both consent levels. Compare member attribution with anonymous guest data. Private question labels and answers must be absent from the gallery. Verify lazy loading, paging, zoom, grid, fullscreen, re-encoded images and no caching. |
| D1a | On a real touch device pinch around a photo and drag. Verify no accidental opening after panning, normal tapping still opens the viewer, keyboard zoom works and the grid still scrolls. |
| D1b | In Report → My reports, check more than 24 own proofs. Filter by exact localized category, consent, status and local dates including midnight. Check the older page, clear filters, open a private proof and verify another member cannot read it. Verify the embedded action version filter through PostgREST. |
| D2 | Withdraw sharing and report a photo. Verify denial on subsequent requests and during processing, moderation reason, notifications and unchanged reward. Test a deletion request without deleting any records. Verify read-state and community isolation. |
| E1 | A zero-balance member can propose. Check draft privacy, submit, clarify, reject and publish. Confirm active members can read before voting opens. Open separately and check closure audit. Compare immutable eligibility and weights before and after a transfer, policy change and repeat ballot. Test thresholds, quorum, ties, deadlines and change restrictions. |
| E1a | In Voting policy check blank inputs, fractional days and 100% support are blocked. Publish 365 days, 100% quorum, 50.5% support and no vote changes. Verify a fresh policy version and unchanged existing proposal rules. Check stale publication is refused. |
| E2 | Confirm inactive, revoked and other-community callers cannot close voting. An active member can close after deadline. Verify recorded results, implementation tracking, notifications, audit and absence of automatic transfer or code execution. |
| F1 | Compare founder dashboard, monthly totals, CSV and JSON with synthetic source records. Verify ordinary users and founders without MFA cannot access them. Check private records and direct writes with separate real role sessions. |
| G1 | Run the preservation matrix in docs/TESTING.md after edits, rollback and a simulated upgrade. Rehearse incident recovery from the off-site copy. Test HTTPS installation on actual supported devices, restart, offline behavior and logout. Check service worker scope and cache contents. |

## Production observation after separate approval

Use read-only checks first. Verify HTTPS and the intended revision, public landing and language, anonymous totals and gallery privacy, absence of privileged data, current Edge health, error rates, version sequence and balance reconciliation. Verify authenticated reads only with approved test identities. No destructive, forced-failure, concurrency, recovery, signup, publishing, voting or wallet tests on live data. Any separately authorized canary write requires defined scope and preservation of its audit history. Record results independently of rehearsal. Stop on a discrepancy and notify the approved release operator.

## Discovery extension · pending implementation and separate approval

Use only synthetic examples and the isolated environment gates above. Keep disabled until all layers are verified.

| ID | Required check |
|---|---|
| OD1 | Submit only a photo and description as active member. Reject guest, revoked, pending, suspended and cross-community direct calls. Test disabled settings, upload quotas, forged paths, duplicate requests and private defaults. |
| OD2 | Authorize photo separately with consent. Check one stable key, pending status in both languages and no zero placeholders. Verify separate guest permission, anonymous network output, rejection without removal and withdrawal during download. |
| OD3 | Two members independently assess and request details. Test moderation, notifications, permissions, malformed fields, text escaping, private data and attempts to edit another assessment, issue credits or change balances. |
| OD4 | Founder without MFA is denied. With MFA revise, combine, reject and calculate independently. Verify immutable sources, versions, units and evidence. Check private approval never shares a photo. |
| OD5 | Race approvals, retries, rejection and withdrawal. Verify no self-award, one original contributor, exactly one eligible credit and one physical total, same photo key, frozen policy, enforced caps and reconciled corrections. |
| OD6 | Promote to an inactive bilingual draft, preview and publish independently. Verify original history and balances, no private data copied, legacy catalog flows, backup and populated upgrade. |
| OD7 | Load reward history with MFA. Inspect an approved discovery after changing policy. Race two identical reductions and verify one receipt, one notification and one debit at the original terms. Reject stale amounts, conflicting reasons and overdrafts. Check net earnings, original joules, Spiral, vote weights and postflight. |
| OD8 | Set a shared limit of two. Upload one unattached JPEG. Race a catalog proof and discovery proof. Expect one success. Confirm another account is independent, rejected inserts roll back, UTC reset works, and Storage prechecks consume no extra slots. Check private schema isolation. |
| OD9 | Test verify-proof on both paths. Reject another account, forged grant, stale object, invalid JPEG and direct unverified submission. Race identical pixel uploads with altered metadata. Require one claim and generic denial without a digest or owner disclosure. Existing reports remain unchanged. Review historical and visually similar submissions manually. |
| OD10 | Test private questions, one contributor answer with concurrent retries, one notification, disabled participation, revoked access, own estimate revisions, original and new records, hidden records and restore under MFA. Verify hidden sources cannot be approved, approved history is immutable and PostgREST links resolve. |
| B46 | Preview below, equal and above a threshold. Check named coefficients in both branches and reject invalid math even in the unselected branch. Publish, submit and revise. Confirm the old report still uses its initial formula and reward terms. Review the Hebrew and English summaries. |
| B47 | Preview W × h × 3600 and W × min × 60. Reject W + h, mixed J and kWh, incompatible conditional results and missing conversions. Check Hebrew and English errors. Attempt both save modes directly. Compare earlier estimates, approved reports and ledger before and after. |
| B48 | Compare balances, ledger, approved reports and frozen voting weights before and after saving policies. Deny members and Founder without MFA. Race two tabs from one version. Verify one winner, reject tampered terms and test both locales. Publish an action with v1, submit, bind v2, then approve the old report against v1. Confirm new estimates use v2 and daily and weekly caps span versions. Check Founder earns zero and no points issue from preview. |
| B49 | In isolation, retain pending examples on both paths through upgrade. Verify the 1,000 seed and MFA-only history. Deny non-Founder, AAL1, direct writes, invalid rates and stale versions. Cancel in Hebrew and confirm in English. Race two tabs. Publish 1,000,000 once. Submit 1 MJ on each path with sufficient caps and verify 1 JAwL each after explicit approval even after another rate change. Check old pending conversions, audit, ledger, limits, balances, joules and frozen votes. |
| B50 | In an approved isolated environment check timer absence first. Enable the optional timer per MIGRATIONS.md. Preview a saved bilingual draft with content and appearance changes. Reject members, AAL1, invalid dates and stale versions. Cancel one entry. Race two tabs and supersede with a new draft. Schedule again, close Studio, verify old guest content before due and one audited publication after the next tick. Check history and rollback, unchanged currency and previous drafts. Pause the timer before restore. |
