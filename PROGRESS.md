# JAwL handover

**Release candidate preparation. Claude Code is integration owner since 2026-12-23. A second Claude takes the visual redesign, see the split below.** Shared branch `dev/reconciliation` in JawlWebsite/JAwL-Test. The checkpoint is the branch tip (`git log -1 --oneline`). Baseline `f41ac94`. The JAwL-Test database is at 0067 with all four Edge Functions deployed; see the current state below. The website is not deployed. PR review and live approval remain separate.

## Transfer-source · 2026-12-31

Migration 0068 and its line in the wallet are tested locally. The Founder approved both steps on 2026-12-31: 0068 is installed on JAwL (functions, grants and triggers equal the local build, parts equal the balances) and merged to main. JAwL-Test stays at 0067. Checks: all SQL suites with a new tests/transfer_source.sql, acceptance on the local stack, browser, unit and demo tests. The published site is 0aee291 until the Founder publishes the new main.

## Register-hints · 2026-12-31

Client only, in dev/reconciliation, not in main. The registration form checks the same rules as the register function before sending and marks each field. Two attempts on the site that day were refused, most likely over the input: the function answered 400 within 18 ms, before the human check. Checks: type check, build, 55 browser, 33 unit and 35 demo tests, a Hebrew screen at 390 px. Not run: hosted, a real phone. The English wording is not reviewed.

## Proposal-clarify · based on c3b18fd

Branch `design/proposal-clarify`, client only. **Approved by the Founder and merged into dev/reconciliation on 2026-12-30.** The Founder asked for a clarification on JAwL-Test without a note; review_proposal refused with "reason required" and the form showed only "Action failed". Now "clarify" and "rejected" are disabled until a note is written, and the label (`proposalNote`) says so. The Founder approved editing the two files under the Simplify claim, and the maintenance session was told. Checks: type check, build, `npm test` 33/33, demo 32/32, Chromium 54/54 with the new steps in "submit proposal and review frozen voting figures". SQL suites not run, no server change. Not tested on hosted, Safari, Firefox or a real phone.

## Proposal-buttons · based on 4f19a0f

Branch `design/proposal-buttons`, client only. **Approved by the Founder with all its texts and merged into dev/reconciliation on 2026-12-30.** On JAwL-Test the Founder published a proposal while meaning to ask for clarification. In the review form each button now names its action and asks its own question before sending. The three answers are one list, `answers` in `src/governance/Governance.tsx`. Checks: type check, build, `npm test` 33/33, Chromium 54/54, demo 32/32. An earlier demo run beside the browser suite gave 30/32 (credit and event); both passed alone and in the full rerun, and the cause was not found. Walked through on the local demo from proposal to the returned note. Not run: SQL suites, hosted, Safari, Firefox, a real phone.

## Registration-texts · based on 5d9a3f0

Branch `design/registration-texts`, two texts in src/i18n.ts. **Approved by the Founder with the English and merged into dev/reconciliation on 2026-12-30.** Founder request 2026-12-30: the joining reason stays optional without saying so, and the default community rules are the Founder's new sentence. Rules saved in Studio still replace the default. Checks: type check, build, `npm test` 33/33, Chromium 54/54, demo 32/32, screens at 1280 and 375 px. Not run: SQL suites, hosted, a real phone.

## Energy-units · based on d1236d5

Branch `design/energy-units`, client only, not merged. Founder request 2027-01-02: energy reads as MJ with kWh beside it, kJ below 0.1 MJ, in the report, the report summary, the wallet, Spiral photos, discoveries and the monthly report. Transport uses the same units as electricity, without litres. One place decides: `energy()` in `src/core/number.ts`, shown by `src/core/Energy.tsx`. kWh is left out below 0.01. Where rounding hides joules, estimates and approvals also show the exact number. Inputs, formulas, exports, stored data and rewards do not change, and the Founder's energy fields show the amount in MJ below them. The proposed amount of an independent assessment stays in J, as it is typed. Checks: type check, build, `npm test` 34/34, Chromium 55/55, demo 36/36, screens at 320 and 375 px. Not run: SQL suites, hosted, Safari, Firefox, a real phone.

## Logo-menu · based on 3865ca4

Branch `design/logo-menu`, client only. **Approved by the Founder with its text and merged into dev/reconciliation on 2026-12-31.** Not in main or on the launch site. Founder request 2026-12-31. The button that reset language and theme is gone: the language button and "Community theme" in the theme list do the same. The bell is gone. The logo in a signed-in header shows the number of unread notices, and pressing it opens the list of notices with Log out below, which stays in view on a long list (`src/member/LogoMenu.tsx`, a clear button over whatever logo Studio shows). The list moved there from the Account tab; Log out also stays in Account, and before the Founder's code. Escape or a press elsewhere closes it. New text: "הודעות ויציאה" / "Notifications and log out", read by screen readers and shown under the pointer. Checks: type check, build, `npm test` 33/33, Chromium 55/55, demo 35/35, screens at 320, 375 and 1280 px in both languages as member and Founder, no overflow. Not run: SQL suites, hosted, Safari, Firefox, a real phone.

## English-menu · based on b217baf

Branch `design/english-menu`, client only. **Approved by the Founder and merged into dev/reconciliation on 2026-12-30.** Not in main or on the launch site. The member menu has its whole row, so it no longer wraps from 1000 px up in either language, and the status sits between its neighbours while the button that resets language and theme is shown, so it no longer covers the bell. The Founder's top menu, an option in Studio, got the same fix; at 1000 px in English it still takes two lines, without overlap. In English the reuse store is called "Waste repository" everywhere in the site. One Founder label, "The reuse store is open", comes from 0057 in the database and stays until a migration changes it. On phones the three Community parts are closer together and fit one line at 375 px; at 320 px in English they take two. Measured before and after at 1000 to 1440 px, both languages, member and Founder, both menu places: 20 of 60 cases wrapped or overlapped before, 2 wrap now. Checks: type check, build, `npm test` 33/33, Chromium 55/55 with a check that fails on the old rules, demo 32/32. Not run: SQL suites, hosted, Safari, Firefox, a real phone.

## Reuse-name · based on c55de9e

Client only. **Requested and approved by the Founder and merged into dev/reconciliation on 2026-12-30.** The part of the Community tab is called "מאגר הזבל" again instead of "שימוש חוזר"; the English stays "Reuse". Report is the first tab and the Spiral the second: rightmost in Hebrew, leftmost in English. A tab order saved in Studio keeps its order; neither JAwL-Test nor the launch project had one on 2026-12-30. Members already start on Report. The Founder reported landing on Account; this was not reproduced on the demo in either language, as a member or as the Founder, who starts in the Founder workspace. The recovery codes reminder above the report leads to Account. A new browser test checks the start and the order in both languages. Seen and not changed: at 1280 px in English the member menu wraps to a second line and the status touches the bell. Checks: type check, build, `npm test` 33/33, Chromium 55/55, demo 32/32. Not run: SQL suites, hosted, a real phone.

## Welcome-texts · based on 99acdb5

Branch `design/welcome-texts`, client only. **Approved by the Founder and merged into dev/reconciliation on 2026-12-30.** The launch site was published from c489e05, before this and before Registration-texts, so it shows neither until it is published again. Its Studio already has a heading, "ברוכים הבאים לעולם הג'אול!", which stays in place of the default. Founder request 2026-12-30 for the screen after the first sign-in: the heading is "ברוכים הבאים לעולם־ג'אול!", the line "חברות פעילה. חוסכים אנרגיה..." is gone and the button says "Let's do it" in both languages. The English heading is unchanged. The Hebrew default no longer follows the app name in Studio; a heading saved there (Welcome heading) replaces it. The button and the subtitle can be changed only in code: another settings key needs a migration, because valid_base_settings lists the allowed keys. Checks: type check, build, `npm test` 33/33, Chromium 54/54, demo 32/32, the welcome test again after the last layout change, screens at 1280 and 375 px. Not run: SQL suites, hosted, a real phone.

## New project for the launch · 2026-12-29

Founder decisions, passed on by another session with the Founder's yes: January 7 is a closed launch for invited guests with accounts opened in advance; real users go to a new clean project; a check on January 3. JAwLive is paused by that session. The new project JAwL, ref sxtrjjycfzxgosvpefad, was read only here: empty, no functions, wide default privileges. **On 2026-12-30 the Founder installed the database, 0001 to 0066, and it reads equal to JAwL-Test.** photo, verify-proof and recover were deployed the same day with the Founder's approval, bundles equal to JAwL-Test. **register was deployed on 2026-12-31 with the Founder's approval**, version 1, JWT check off, bundle equal to JAwL-Test, not yet exercised. The Founder chose to keep registration on Founder approval, without an invitation code. The site was published from 46ffe4f the same day.

Migration 0067 (transfer with a reason or a photo, the Spiral, conditional transfers) and the short add-action form are built and tested locally: all SQL suites, acceptance with real Storage and the photo function, 55 browser, 33 unit and 35 demo tests. **On 2026-12-30, with the Founder's approval, 0067 was installed on JAwL** and its functions, grants, policies, triggers, constraints and columns read equal to the local build; existing rows unchanged. main is 46ffe4f. The Founder still has to publish it, until then transfers on the site do not work. **On 2026-12-31, with the Founder's approval, 0067 was installed on JAwL-Test too**: its functions, grants, table, policies and triggers equal a local build, and every existing row and stored file count is unchanged (`ops/postflight.sql` was not run there). The published privacy text needs a line about transfer photos.

The ordered plan is docs/NEW_PROJECT_HE.md. Rehearsed on a clean local stack: FRESH_INSTALL.sql to 0066, postflight, privileges, a refused second run, opening accounts with ops/accounts.mjs, first entry and bootstrap_founder, without the register function. The installer now narrows the default privileges first; function and table grants then equal JAwL-Test for the API roles.

Decided the same day: a parent consents in writing by email or phone message, photos with people need the Founder's approval, 40 guests. Draft rules, privacy text and action wording are in docs/proposals/launch-texts.md. The Founder may supply a rules text instead.

main was fast-forwarded from f41ac94 to c489e05 with the Founder's approval, and no workflow ran. The Founder published c489e05 by hand the same day. The live bundle was read: new project address, its publishable key and the new Turnstile site key, no secret or legacy key. The Data API is on. The Founder account was opened with ops/accounts.mjs, completed its first entry and was bootstrapped with the Founder's approval; one authenticator is verified and was used to sign in. Open until January 3: a backup authenticator and recovery codes. The privacy text was published by the Founder and equals the approved wording. The community rules are the built-in default. The five approved actions are ready as Studio templates: saved and calculated on local PostgreSQL, acceptance run, 54 browser tests, 32 demo tests and 33 unit tests passed. Laundry and drying always count one per report. main was fast-forwarded to 0cafe3e with approval and published by the Founder. The Founder then published the five actions and rule v2, one jAwL per approved report and at most 2 reports per member per day. Both were read back and are correct. Phone test started on 2026-12-30: first entry and approval work. The first photo upload was stored, but the browser stopped after the preflight of verify-proof, because the ALLOWED_ORIGIN secret was missing. The Founder added it and TURNSTILE_SECRET. The same report then passed, was approved and paid exactly 1 jAwL (one ledger row), and its photo shows in the Spiral. Password recovery with a code passed on the phone: one code spent and a new sign-in. main was fast-forwarded to 2fdae63 with approval and published by the Founder; the camera button opened the camera on an Android phone. The phone test is complete. The first hosted backup was saved and checked by the Founder on the same day. Next: a backup authenticator, the guest list and the readiness check on January 3. Android offered only stored photos, so phones now have a separate camera button (in dev/reconciliation, not published).

## New Supabase keys · RC-J

**The four functions were deployed to JAwL-Test on 2026-12-29** with the Founder's approval: photo, verify-proof and register version 2, recover version 3, platform JWT check off on all, source read back equal to the repository. Not yet exercised on hosted. No key is changed and the website still sends the old anon key. The function code of 2026-12-28 is unchanged. `tests/acceptance.mjs` now also shows that verify-proof refuses unauthorised callers without the platform's JWT check, and passes with the old and the new keys. JAwLive already uses a publishable key. Order and reasons: docs/SECURITY.md. Next: a hosted check with the old key, then the Founder puts the publishable key in .env.local.

## Fixed-reward · based on c266376

Migration 0066, **on JAwL-Test since 2026-12-29** with the Founder's direct approval. The nine functions and their grants equal the local build, every other function and all reports, ledger rows, balances, votes, actions and settings are unchanged, and the whole of ops/postflight.sql passed at 66. No fixed rule is published: version 1 still pays by energy. One jAwL for each approved report and an optional daily number of reports, chosen in Currency Policy. `currency_points` in 0066 is the only place that chooses between the fixed reward and the energy. Checks on 2026-12-29: six SQL suites with `tests/fixed_reward.sql` and a race of eight reports, `npm test` 33/33, browser 54/54, demo 32/32, type check, build, PWA, acceptance on the local Supabase, backup and restore with 9 checks. Screens seen in Hebrew and English, no overflow at 320 px. Not run: Deno tests, Safari, Firefox, real phones. Waiting for the Founder: publishing the rule and a live test. Recommended to publish the rule only after the vote that ends on 2027-01-05.

## Simplify · based on 19d5af5

Migration 0065, **on JAwL-Test since 2026-12-29** with the Founder's approval. Another session applied it seconds before a second run, which stopped on the version key and changed nothing. evaluate_report, its grants and the proposal constraints equal a local build, and existing rows are unchanged. The maintenance session then ran the whole of ops/postflight.sql at 65 and it passed. Tested on hosted by the Founder on 2026-12-29 and read back: a quantity corrected from 1 to 5 km, approved and paid once (10,000), with the original in the audit log; a proposal with a title only; and votes of ben for and tair against. Open on hosted: publishing a photo, a duplicate photo, a report from another account and withdrawing sharing. The Founder's local copy may be updated to the branch tip. Member tabs: `src/governance`, `src/community`, `src/wallet`, `src/member`, `src/spiral`; the Founder's correction is `Evaluate` in `src/energy/Reports.tsx`. Checks: the six SQL suites with tests/quick.sql extended, `npm test` 33/33, browser 54/54, demo 31/31, type check, build, PWA, tests/acceptance.mjs on local Supabase with real sign-in and authenticator, and backup and restore at 65. Viewed in Hebrew and English at 390 and 1280 px, and no overflow at 320 px. Not run: Deno checks (no Edge Function changed), Safari, Firefox, real phones. Labels that are not the Founder's own words and wait for review: אפשרויות נוספות, הצבעות קודמות, פרטי ההצעה, עדכון כמות, and the English texts. Next: the Founder reviews the screens. The first hosted vote opened on 2026-12-29 and ends on 2027-01-05 at 10:21 UTC, with frozen weights ben 1,500 and tair 500.

## Report-distance · based on 19c1844

Branch `design/report-distance`, client only. **Approved by the Founder and merged into dev/reconciliation on 2026-12-29.** The short form asks for the distance when the action's unit is km (`asked` in `src/energy/QuickReport.tsx`). On hosted, two reports by ben failed on 2026-12-29: the first used an action version replaced a minute earlier, the second a photo that had already been sent. The form now names a used photo with the existing text storePhotoUsed, and loads the published version after such a failure. Checks: `npm test` 33/33, browser 54/54, build, PWA, type check, demo 31/31. The trust test had failed twice under load because it did not wait for the page to load after switching person. It now waits. Not tested on hosted or on a real phone.

## Auto-limit · based on 19d5af5

Branch `design/auto-limit`, client only. **Approved by the Founder and merged into dev/reconciliation on 2026-12-29.** The Founder asked for an automatic limit. `withLimit` in `src/energy/RewardLimits.tsx` fills the daily limit with the cap per report when Studio opens an action without limits. Nothing applies until the Founder publishes that action, and the field can be changed or cleared. Published actions keep their terms. Checks: `npm test` 33/33, demo 31/31, type check, build, PWA. Browser 53/54 in a parallel run: "Founder counts cover more than 20 waiting records" once clicked under the floating menu, and then passed 14 of 14 repeats with the change and 9 of 9 without it. After merging Simplify the full run again gave 53/54 while other suites ran: the first test, the welcome screen, timed out once and then passed 6 of 6.

## Limit-hints · based on d974d5a

Branch `design/limit-hints`, no migration. **Texts approved by the Founder and merged into dev/reconciliation on 2026-12-29.** On hosted the Founder published limits of 7 and none, so two reports by a trusted member waited. `limitNotes` in `src/energy/RewardLimits.tsx` compares the limits with the previewed example, `Designer` shows it and repeats a warning in the publish question, and `src/founder/Trust.tsx` lists actions without a limit. The per-report cap has a clearer label. Local checks for both parts: `npm test` 33/33, browser 54/54, demo 31/31, type check, build, PWA, 320 and 390 px in Hebrew. Not run: SQL suites and Deno (nothing there changed), Safari, Firefox, real phones.

**One per report**, Founder decision 2026-12-29, same branch, client only. `counted` in `src/energy/QuickReport.tsx` sends one, or the report default from Studio, with the action's required statements, so automatic approval works from the short form. Reports that cannot count one still go without a quantity and need 0063.

## Quick-report · based on fa15a1d

Migrations 0063 and 0064, local only. Client: `src/energy/QuickReport.tsx` on the report page, `Evaluate` in `src/energy/Reports.tsx` in the review queue, `name_photo` in the member's history. `Estimates` stays for Founder credit. Local checks: SQL suites with tests/quick.sql, `npm test` 33/33, browser 54/54, demo 30/30, type check, build, PWA, and tests/acceptance.mjs on local Supabase. Checked in Hebrew and English at 390 and 1280 px. Not tested on a real phone. The form needs 0063, so the hosted acceptance run stays on 509f3de.

## Founder-credit · based on df31806

Migration 0062, approved by the Founder on 2026-12-29. **Applied to JAwL-Test the same day** with the Founder's direct approval. Only that file ran, through the SQL connector. The changed functions, columns, constraints and triggers equal a local build, and the postflight of 34c6465 passed at 62. Members, settings, discoveries and the empty ledger are unchanged. Not tested on hosted: a credit. Do not update the Founder's local copy past 34c6465 until 0063 and 0064 are applied, each needing approval. Server: `supabase/migrations/0062_founder_credit.sql`. Client: `src/founder/Credit.tsx` inside the ordinary calculator (`Estimates` with `credit`), shown under Members. Rules: docs/proposals/founder-credit.md.

Local checks: the six SQL suites with tests/credit.sql and one reviewed privilege addition, `npm test` 33/33, browser 54/54, demo with demo/credit.test.mjs, type check, build and PWA. On local Supabase with real sign-in and authenticator, tests/acceptance.mjs passes with refusals and three simultaneous requests that pay once. Backup and restore pass with a credit that has no photo. 0061 and 0062 were applied to JAwL-Test on 2026-12-29.

## Walkthrough-trust · based on 509f3de

Branch `design/trust`, migration 0061. **Texts and decisions approved by the Founder and merged into dev/reconciliation on 2026-12-28. 0061 was applied to JAwL-Test on 2026-12-29.** Only that file ran, through the SQL connector, with the Founder's direct approval. Changed functions, columns, constraints, triggers, policies, indexes and grants equal a local build of the same migrations, ops/postflight.sql passed at 61, and no permission is granted. Every existing table kept its fingerprint, apart from the new empty column on discovery_publications and one rate counter that live use updates. No backup exists. On hosted the Founder granted approve and issue to two test members on 2026-12-29. One report then waited for review as designed, because its action has no daily or weekly limit. An automatic approval was not seen on hosted yet. Server: `supabase/migrations/0061_member_trust.sql`. Client: `src/founder/Trust.tsx` on the member card, `src/energy/trust.ts` with the one list of permissions, `src/founder/queues.ts`, `src/energy/Reports.tsx`, small edits in Discovery and Spiral. Demo: `demo/trust.mjs`.

Verification, local and synthetic: the six SQL suites with the new tests/trust.sql and a race of six similar reports, three reviewed privilege additions, `npm test` 33/33, build, PWA check, mocked Chromium 52/52, demo 30/30, no overflow at 320, 390 and 1280 px. The queue filters and finish_report also ran through PostgREST 12.2.12 on a disposable local cluster, and ops/postflight.sql passed there with automatic approvals. After those runs only the spacing of the permission labels changed; the type check, build, trust demo test and Founder browser tests ran again. In the shared browser test mock, the photo filter is now also recognised in its new `or` form. Not run: Deno (no Edge Function changed), Safari, Firefox, real phones, hosted Supabase.

The review queue needs 0061. This is done on JAwL-Test.

## Event accounts and password change · based on 54e9e21

Website and one local tool: no migration, Edge Function, dependency or hosted change. `src/auth/ChangePassword.tsx`, the first entry in `Finish` (src/auth/Forms.tsx) and `ops/accounts.mjs`. Steps: docs/EVENT_ACCOUNTS_HE.md.

The server accepts a new password from an open session without the old one, so the form checks the current password with a separate sign-in and robot check. The first-password mark is in user metadata, which the member could remove without the form.

Local checks: `npm test` 33 of 33, browser 54 of 54, demo 30 of 30, type check, build and PWA pass. On local Supabase the tool opened two accounts, a rerun changed nothing, an existing name was refused, the first password stopped working after the change and another device was signed out. Not tested: Windows, and Supabase's sign-in limit for many people on one Wi-Fi.

## Release readiness · based on f0347df

Assessment: docs/LAUNCH_READINESS_HE.md. Nothing hosted changed: no migration, deployment, publication or setting.

| Work | State |
|---|---|
| Evidence | Wording in src/energy/catalog.json and docs/proposals/proof-rules.md waits for the Founder. Numbers unchanged |
| Second photo | Kept as built. The Founder accepted that publishing shows both photos and that a photo already used alone is not recognised inside a joined one. The form tells the member that both are shown |
| Acceptance | tests/acceptance.mjs passes on local Supabase with old and new keys. docs/HOSTED_ACCEPTANCE_HE.md waits for approval. Voting takes 7 days |
| Backup | ops/backup.mjs restored equal between two local stacks. Never run against a hosted project |
| Keys | Functions read both kinds. Not deployed |
| Event | docs/EVENT_WALKTHROUGH_HE.md, checked by demo/event.test.mjs |

Local checks: `npm test` 33 of 33, browser 52 of 52, demo 29 of 29, type check, build, PWA and structural privileges pass. ops/postflight.sql stops on the local data with "Report missing proof metadata", on the source as on the copy, because the local test reports were inserted without photos in Storage. The other SQL suites were not run, because no migration changed.

## UX-prelaunch · based on 0f44397

Branch `feature/ux-prelaunch`. The Founder's review of 2026-12-28 (six points, base 0f29754). Website only: no migration, Edge Function, dependency or published setting changed.

| Point | State |
|---|---|
| 1 Guest screen | Already delivered by Guest-layout, approved and merged the same day. Not touched |
| 2 Founder workspace | Done. One section at a time, daily work apart from settings. With the same synthetic load the overview on a 390 px phone is 2,567 px high instead of 12,151 |
| 3 Pending counts | Done. `src/founder/queues.ts` holds one definition per queue for counts, lists and links |
| 4 Reporting | Done. See CHANGELOG |
| 4 Six approved actions | All six previewed and published on a local Supabase stack at 0060. On JAwL-Test one is published, by the Founder on 2026-12-28 (conventional dryer, v1), identical to src/energy/catalog.json. Five wait. Publishing needs the Founder's own signed-in session and separate approval, see docs/DECISIONS.md |
| 5 Mobile | Done in Chromium at 320, 390 and 1365 px |

Queue counts were checked on a local Supabase stack at 0060 with real Auth and PostgREST: 30 reports, 42 photos, 27 energy decisions, 24 replies and 23 proposals. The earlier client showed 20, 30, 20, 17 and 20. Every record was reachable, and the first and last of each queue opened at 320 px in English and at 390 and 1365 px in Hebrew.

Checks on this revision: `npm test` 33 of 33, browser 52 of 52, demo 28 of 28, type check, build and PWA pass. The SQL suites were not run again, because nothing in supabase/ changed. New browser tests cover more than 20 waiting records, a failed queue, sections with unsaved edits and the keyboard, and an unsupported photo.

Not tested on JAwL-Test: everything in this section. The website on the Founder's computer needs only `git pull`. No migration is waiting.

HEIC stays unsupported by decision. There is no compatibility evidence that it is needed.

## Notification bell and live tests, 2026-12-28

Approved by the Founder and built in `src/member/Bell.tsx`, with small edits in App, Home and Safety. Website only, no migration. The bell shows the unread count on every tab and opens the list. Notices refresh every minute while the page is in view and on returning to it. A failed automatic refresh stays silent and the next one tries again. Checks, mocked and local: `npm test` 31/31, build, PWA check, Chromium 47/47, demo 28/28, no overflow at 320, 390 and 1280 px. Not yet tried by the Founder on JAwL-Test.

Live tests on JAwL-Test that passed on 2026-12-27 and 2026-12-28: recovery through the Founder, the recovery codes reminder, the password confirmation field, the reuse store (hidden until receipt, borrow, handover, return) and the forum (topic, reply, hide, restore).

## Guest-layout · based on 0f29754

Branch `design/guest-layout`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-28.** The first screen as the Founder decided on 2026-12-28, see docs/DECISIONS.md. `src/auth/Forms.tsx`, `src/App.tsx`, `src/spiral/Spiral.tsx`, `src/core/total.ts` and `src/style.css`, no migration or Edge Function.

Verification, local and synthetic: `npm test` 32/32, build, PWA check, mocked Chromium 48/48 (one new, and four tests now press Log in first at phone width), demo 28/28, no overflow from 320 to 1440 px in both languages. Not run: SQL suites and Deno (nothing there changed), Safari, Firefox, real phones, the real CAPTCHA.

## Studio-options · based on d1f5c06

Branch `design/studio-options`. **Texts approved by the Founder and merged into dev/reconciliation on 2026-12-28. 0060 was applied to JAwL-Test the same day.** Only that file ran, with the Founder's direct approval. Before it, 0060 passed on a local Supabase stack from 0059 with real Auth. On hosted, structure, function bodies and grants equal that stack, ops/postflight.sql passed at 60, every existing table kept its fingerprint and all saved configurations stay valid. No backup exists. Not tested on hosted: uploading a logo and publishing a points name or menu position. Built for the Founder's request of 2026-12-28. Migration 0060, `src/configuration/Logo.tsx`, `src/core/name.ts`, `src/configuration/appearance.ts`, Studio, Review, Brand and the wide-screen menu rules in `src/style.css`.

Verification, local and synthetic only: six SQL suites with tests/studio_options.sql, two reviewed privilege additions, `npm test` 31/31, build, PWA check, mocked Chromium 46/46, demo 28/28, no overflow and a menu that stays in view from 320 to 1440 px in both languages with the menu at the top. Not run: Deno (no Edge Function changed), Safari, Firefox, real phones, hosted Supabase.

Order: 0060 is applied to a project, with separate approval, before a website containing it is published there. This is done on JAwL-Test, so the Founder's local copy may be updated. Before that it had to stay at a commit whose schema ends at 0059, `d926ecd` or its documentation-only successors: with the newer client, saving the new Studio choices fails on JAwL-Test. On 2026-12-28 the Founder also asked for the menu above for members, the report screen after sign-in and "העברת jAwL", all built here. A navigation saved earlier in Studio with the Spiral as default tab keeps it until the Founder changes the default tab. The report screen on JAwL-Test offers no catalog action because none is published there, see Catalog-draft in TASKS.md. The Founder reported this as missing.

## Resume in Codex or Claude

Read AGENTS.md and check git status before switching. Fetch origin and fast-forward dev/reconciliation only. The development schema ends at 0067 and the next free number is 0068. JAwL-Test is at 0067. Follow the open RC items in TASKS.md. Assisted recovery v1 and v2 are replaced by 0059. Preserve wip/claude-assisted-76b21b0 and wip/claude-recovery-v2-71cb376 unchanged. Gemini data remains excluded pending Founder approval. Preserve existing Windows demo state.

### Ownership and handover verification · 2026-12-23

Starting at `71cb376`. An independent run of `sh tests/verify.sh` passed on PostgreSQL 17.12 (the hosted version), Node 22.24 and Deno 2.9.10: 26 Node, 38 mocked Chromium, 10 demo and 8 Deno tests, plus build, PWA, all SQL suites and an unchanged privilege snapshot. It used `CHROMIUM_PATH` because the pinned Playwright build was not installed; a first run without it stopped at the PWA step. The regenerated 0006 upgrade SQL matched the handover package byte for byte (SHA-256 `b3448003e914bc0ed8fc5c6a3d45808dd03140c02c70fab2b42427e5243a9203`). That digest is reference only and will change with 0052. On a synthetic 0006 fixture the upgrade changed no existing row and no existing column, constraint, trigger, index or policy definition. Hosted facts in the package were not rechecked.

### Work split and current state · 2026-12-26

The Founder had this split passed on through another session. It overrides the sole-owner line in AGENTS.md for the redesign only.

| Owner | Scope |
|---|---|
| Claude Code (this branch's integration owner) | `supabase/`, `ops/`, `tests/` for SQL and functions, all migrations including 0053, `src/api.tsx`, hosted JAwL-Test and merges into dev/reconciliation |
| Second Claude | Visual redesign, starting from `f1241ed` or later: presentation in `src/`, `src/style.css`, `public/`, design documents and screenshots |

For the second Claude:

- Work on your own branch, for example `design/<topic>`, and hand it over for integration. No migrations, no changes to Edge Functions, and no hosted access or deployment.
- Read CLAUDE.md, AGENTS.md, docs/SPEC.md, docs/DECISIONS.md, this file and TASKS.md first, then claim VR-1 in TASKS.md.
- Keep existing behavior, texts in both languages, RTL and accessibility. Run `npm test`, `npm run build` and `npm run test:browser`.
- Recovery screens only after reading `supabase/functions/recover/handler.js` and `src/auth/Forms.tsx` here. The current contract is username, new password, single-use code and CAPTCHA. Assisted recovery is the 0059 flow in src/auth/Assisted.tsx: do not add other screens for it or merge its wip branches.

State: JAwL-Test is at 0067, and all four Edge Functions are deployed. main is unchanged at `f41ac94`. The controlled test passed on 2026-12-27, see below. Waiting on the Founder: a look at the Community tab, header and password switch from the local site.

### Recovery help checkpoint · 2026-12-27

Migration 0059, the recover function and client (src/auth/Assisted.tsx, src/founder/Recovery.tsx, src/member/CodesReminder.tsx). **Applied to JAwL-Test on 2026-12-27 with the Founder's approval:** only 0059 ran, then recover was deployed as version 2, JWT check off as before. Structure, function bodies and grants equal the tested local stack, ops/postflight.sql passed at 59 and every existing table kept its fingerprint. No backup exists. **Live test passed the same day from the local site:** test_register recovered through the Founder twice, with approval and use logged, both requests closed and 8 new codes created. The first new password was refused at sign-in 17 seconds later and the second one worked. A typing mistake is likely but not proven: the recovery form asks for the password once. The Founder's local copy may be updated to this schema.

Verification, local and synthetic only: six SQL suites with tests/assisted.sql, 5 reviewed privilege additions, `npm test` 30/30, build, PWA check, mocked Chromium 44/44, demo 27/27, no overflow at 320 and 390 px, and 33 checks on a local Supabase stack from 0058 to 0059 through real Auth and the real function, including six approvals and six finishes at once.

Limits: the demo has no recovery flow. The request works only in the browser that made it. If Auth refuses the new password after approval, a new request is needed.

### Registration passed on JAwL-Test · 2026-12-27

The Founder registered test_register and test_register2 from the local site, approved both and signed in as test_register2, whose display name appears in the header and in Account. register answered 200, and both applications recorded username registration with settings version 10. The Founder signed in with the code before approving.

test_register never signed in: every attempt was refused as wrong credentials. Nothing in the client or function explains it. A mistyped password is likely but not proven. It led to RC-N. Hosted now has 5 accounts and 19 audit rows, and an empty ledger. The Data API was on during the test.

### 0057 and 0058 applied to JAwL-Test · 2026-12-27

With the Founder's approval, only these two files ran, in order, through the SQL connector, after a review of 0057. Functions with their grants, columns, constraints, indexes, triggers, policies and table privileges equal the local Supabase stack that passed the checks. ops/postflight.sql passed at version 58. Every existing public, private, Storage and Auth table has the same fingerprint as just before. The only new rows are the reuse row in rule_areas and the two version records. No backup exists. main and the published website are unchanged.

Before this the Founder had approved one library workshop from the local site, which is kept. **Not tested on hosted:** the forum, notes and the reuse store, including its photo upload.

The Founder's local test copy may be updated to a commit whose schema ends at 0058. Apply any later migration to JAwL-Test before updating it again.

### 0055 and 0056 applied to JAwL-Test · 2026-12-27

With the Founder's approval, only these two files ran, in order, through the SQL connector.

- Before: on a local Supabase stack at 0054 both applied, every older table kept its fingerprint, and forum, library, workshop, registration and transfer calls passed through real Auth and the API. Password-only Founder calls and direct reads of the private tables were refused. All six SQL suites passed.
- After: functions with their grants, columns, constraints, indexes, triggers, policies and table privileges on hosted equal that local stack. ops/postflight.sql passed at version 56.
- Every existing public, private, Storage and Auth table has the same fingerprint as just before. The only new rows are the two in rule_areas and the two version records.
- **Not tested on hosted:** any forum or library action. No backup exists. main and the published website are unchanged.


### 0053 and 0054 applied to JAwL-Test · 2026-12-27

With the Founder's approval, only these two files ran, in order, through the SQL connector. Each installed function body matches the repository file.

- ops/postflight.sql passed at version 54. All other functions, triggers and grants are unchanged.
- Fingerprints of every public, private and Storage table match those taken just before, except schema_migrations. Three Auth tables changed because an open browser tab of test_member renewed its session at 07:59:53 UTC, confirmed in the Auth log.
- The Data API is off: its log reports no exposed schema. With separate approval register was deployed later the same day, version 1, JWT check off, source read back equal to the repository. No backup exists. main and the published website are unchanged.
- **Not tested on hosted:** registration and a Founder transfer.

Next: the Founder turns the Data API on and registers one synthetic member. Keep "Allow new users to sign up" off, because register creates accounts through the Auth admin API.

### Author note checkpoint · 2026-12-27

Branch `design/author-note`, on top of `design/reuse` `c6203b1`. **Merged into dev/reconciliation on 2026-12-27 after Reuse. Applied to JAwL-Test the same day.** Migration 0058 is additive, see docs/MIGRATIONS.md. Client: src/community/Notes.tsx, used by Forum.tsx and Library.tsx.

Verification, local and synthetic only: six SQL suites on PostgreSQL 17 with tests/notes.sql; 3 reviewed additions to the privilege baseline; a local Supabase stack taken from 0054 to 0058 with unchanged older tables, postflight, and notes sent and read through real Auth and the API; tsc, `npm test` 26/26, build, PWA check, mocked Chromium 41/41 and demo 27/27. One demo test timed out on page load in a run that shared the machine with two other suites, and passed alone. No overflow at 320, 390 and 1280 px. Not run: Deno (no function changed), Safari, Firefox and real phones.

Limits: no change or deletion of a sent note, no private answer, no notes on replies or reuse objects.

Next: the Founder tries a note from the local site.

### Reuse store checkpoint · 2026-12-27

Branch `design/reuse`, base `6a92349`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-27. 0057 was applied to JAwL-Test the same day.** Migration 0057 is additive, see docs/MIGRATIONS.md. Client: src/community/Store.tsx, with shared search and choices in shared.tsx. The photo upload and the private thumbnail moved unchanged from Reports.tsx and Overview.tsx to src/core/photo.tsx. No Edge Function changed.

Verification, local and synthetic only: all SQL suites on PostgreSQL 16 including the populated 0006 upgrade, dump and restore, and tests/reuse.sql; 11 reviewed additions to the privilege baseline and one Storage read policy, added to the ops checks; concurrent requests never gave one object to two members or passed the member limit; tsc, `npm test` 26/26, build, PWA check, mocked Chromium 41/41 and demo 25/25 (three new in demo/store.test.mjs). No overflow at 320, 390 and 1280 px. Not run: real Supabase Auth, Storage and API, Deno (no function changed), Safari, Firefox and real phones.

Limits: one photo per object, no change of a due date, no notice when a loan becomes late, only a mark. A photo already sent as evidence cannot be used for an object.

Logo: the Founder sent a chalk sketch and four drafts were made outside the repository. The Founder chose the gold coin with small changes to J and L (version B) and may refine it later. Built on branch `design/logo`, base `5b1527e`, approved by the Founder and merged into dev/reconciliation on 2026-12-27, **not published**. To refine it, change the points or colours in ops/logo.mjs and run `node ops/logo.mjs`, then raise the cache version in public/sw.js. The coin with ridges appears on the guest page, a simpler one in the member header, tab and app icons. ops/package.py no longer stops at migration 0052. Checks: tsc, `npm test` 26/26, build, PWA check including every logo file, mocked Chromium 41/41, demo 27/27, no overflow at 320, 390 and 1280 px in both languages. SQL suites not run as no SQL changed. Not run: ops/package.py itself, which works only on dev/reconciliation, Safari, Firefox and installation on a real phone.

Next: publishing a website needs separate approval.

### Knowledge library checkpoint · 2026-12-27

Branch `design/knowledge`, base `086b5e2`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Applied to JAwL-Test the same day.** Migration 0056 is additive, see docs/MIGRATIONS.md. Client in src/community: Community.tsx holds the parts, Library.tsx is new, Rules.tsx draws both settings forms from rule_areas, shared.tsx holds what parts share. The next part needs a rule_areas row, a component and its server functions. Member cards in Founder.tsx now label the display name and username.

Verification, local and synthetic only: all SQL suites on PostgreSQL 16 including the populated 0006 upgrade, dump and restore, and tests/knowledge.sql; 11 reviewed additions to the privilege baseline; concurrent registrations for one seat, never overbooked; tsc, `npm test` 26/26, build, PWA check, mocked Chromium 40/40 and demo 22/22 (three new in demo/library.test.mjs). No overflow at 320, 390 and 1280 px. Not run: real Supabase Auth and API, Deno (no function changed), Safari, Firefox and real phones.

Limits: no uploaded files or pictures, no content reports, no reminder before a workshop, and no member check at the door. A suspended member's seat is not freed automatically.

Next: publishing a website needs separate approval.

### Forum checkpoint · 2026-12-27

Branch `design/forum`, base `0599441`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Applied to JAwL-Test the same day.** Migration 0055 is additive, see docs/MIGRATIONS.md. Client in src/community, with links in Home, Governance, notices and Navigation. Saved five-tab layouts show the Community tab before the last tab.

Verification, local and synthetic only: all SQL suites on PostgreSQL 16 including the populated 0006 upgrade, dump and restore, and tests/forum.sql; 13 reviewed additions to the privilege baseline; tsc, `npm test` 26/26, build, PWA check, mocked Chromium 40/40 and demo 19/19 (three new in demo/forum.test.mjs). One existing browser test now expects six tabs instead of five, an intended change. Not run: real Supabase Auth and API, Deno (no function changed), Safari, Firefox and real phones.

Limits: no search, photos, likes or private messages. Opening another proposal from a discussion replaces unsent text in the new-proposal form.

Next: applying 0055 to JAwL-Test and publishing a website each need separate approval, in that order.

### RC-I, RC-K, RC-L and RC-M built · 2026-12-27

The Founder approved building and local testing. This stage changed nothing on JAwL-Test, main or the published website.

- **Real Auth:** a local Supabase stack was upgraded with the frozen 0052 bundle. There registration failed as on hosted. After 0053 and 0054 it worked, with the real register function and only the Cloudflare reply simulated. Reserved names were refused through admin creation, public sign-up and email change. Existing rows were unchanged and postflight passed.
- **Second factor:** with a real TOTP code the Founder's transfer was refused before the code and accepted after it. A member's transfer works with the password alone.
- **Suites:** all SQL suites including the populated 0006 upgrade, an unchanged privilege snapshot, 26 app, 40 browser, 14 demo and 10 Deno tests, build and PWA. One demo test timed out once while other suites ran beside it, then passed alone and in two full runs.
- UPGRADE_FROM_0006.sql generated now covers 0054, so its digest differs from the one applied to JAwL-Test. Do not run it there. See docs/MIGRATIONS.md.

### VR-1 visual redesign checkpoint · 2026-12-26

Branch `design/visual-redesign`, base `b4489d3`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-26. Not deployed.** Presentation and the default color mode only: no migration, Edge Function, SQL, `src/api.tsx`, text, request or hosted change.

- src/style.css is one ordered design system instead of three overlapping passes. Every shade derives from the Founder's palette, including the page background.
- Photos sit along one growing Spiral arm drawn with the leaves of the JAwL mark (src/spiral/Seeds.tsx). Order, size, spacing, zoom, drag and pinch settings still apply. Photo positions therefore differ from before.
- Buttons have three levels: main, ordinary and destructive. Closed sections are cards with an arrow. Guests on wide screens see the Spiral beside sign-in, and the Founder has a side menu.
- Rubik (Hebrew and Latin, 43 kB, SIL Open Font License, src/fonts) is served by the app itself and applies to the existing sans choice. Serif is unchanged.
- The recovery screen is the existing form restyled. It was checked against supabase/functions/recover/handler.js: username, new password, single-use code and CAPTCHA. Nothing was added for Founder-assisted recovery.

- Second pass, at the Founder's request: the other screens follow the Spiral screen. Report and Wallet have their figures in a side column on wide screens. Report forms, wallet transfer and transactions, proposals, Account photos and the Founder queue sit on the Spiral's lit panel, and Welcome uses the same light. Closed Wallet and Votes show the leaf arm. On phones the Report figures now come before the forms instead of after them. Votes stays full width.

- Third pass, at the Founder's request ("this is the design I meant, mainly the colours", about the dark Spiral image): dark is the fallback color mode in src/configuration/appearance.ts instead of the device setting, so every screen opens in it. This is a changed default, not only styling. A visitor's own choice and a published mode still win, so if JAwL-Test has a published Device or Light mode, the Founder picks Dark in Studio and publishes. "Restore basic branding" in Studio now gives dark. The PWA launch background matches.

Verification of the final code, local and synthetic only: `npm test` 26/26, `npm run build` (existing chunk-size warning), PWA check, mocked Chromium 38/38 and demo tests 10/10. One browser test was updated for the new default mode (preview dark then light, so it still proves that a preview does not change the live page). One demo run failed on 5-second click timeouts while three other suites ran beside it. Run alone it passed twice. SQL, privilege and Deno suites were not run because no file they cover changed. No page errors or horizontal overflow in the captured screens. Not checked: hosted, native Windows, Safari, Firefox and real phones.

Open: Wallet and Votes still open on a closed section, because opening them directly is a behavior change listed under Walkthrough-operations. Next step: none for VR-1. Check the published color mode in Studio when JAwL-Test reopens.

### Walkthrough-operations checkpoint · 2026-12-26

Branch `design/walkthrough-operations`, base `5f61b2e`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-26. Not deployed.** Implements the 2026-12-20 decision in docs/DECISIONS.md for the member side. No migration, Edge Function, `src/api.tsx` or hosted change.

- src/member/Overview.tsx is the member overview. Photos load through the existing private Storage policy.
- src/member/notices.ts finds a notice's record. Notices hold no record ID, but the server writes each one in the same transaction as its event, so both carry the identical time. Only one exact match counts. A clarification or rejection of a proposal, a closed vote and a record re-reviewed later have no matching time and open the section. Links to tabs the Founder hid are not shown. A new migration that writes notices outside the event's transaction would break exact links; a record ID column would remove that limit.
- src/core/records.ts is the shared "open this record" helper, moved out of founder/Operations.tsx. It now waits for the tab to appear.
- The leaf-arm panel for closed Wallet and Votes from VR-1 is gone, because neither starts closed anymore.
- Demo events and their notices now share one time, as on the server.

New functional labels, approved by the Founder: סקירה, יתרה, התראות שלא נקראו, בקשות פתוחות, דיווחים בהמתנה, הצבעות פעילות, החיסכון באנרגיה אושר, הוגש, קודי שחזור.

Verification, local and synthetic only: tsc, `npm test` 26/26, build, PWA check, mocked Chromium 39/39 (one new) and demo 13/13 (three new in demo/overview.test.mjs). Three existing browser tests were adjusted because Wallet, Votes and the proposal form no longer need opening and the filters do. SQL, privilege and Deno suites were not run because no file they cover changed. Exact notice links were checked against the migrations by reading and in the demo, not against a real database. Not checked: hosted, Safari, Firefox and real phones.

Next: after JAwL-Test reopens, check one approval notice and one transfer notice there.

### Walkthrough-sharing checkpoint · 2026-12-26

Branch `design/walkthrough-sharing`, base `7f77960`. **Approved by the Founder and merged into dev/reconciliation on 2026-12-27. Not deployed.** Implements the 2026-12-20 sharing decision for catalog reports and, by the Founder's decision of 2026-12-26 in docs/DECISIONS.md, for discoveries. No migration, Edge Function, `src/api.tsx` or hosted change: the client always sent both choices explicitly and still does.

- The calculator in src/energy/Designer.tsx holds the choice, because the send form is rebuilt after every estimate and would otherwise silently undo an opt-out. After a successful submission the next report starts from the default. Choosing another action keeps an opt-out and clears guest consent.
- Sharing is consent only. The photo is still published only when the Founder approves it.

Verification, local and synthetic only: tsc, `npm test` 26/26, build, PWA check, mocked Chromium 39/39 and demo 14/14 (new demo/sharing.test.mjs). Two existing browser tests follow the new default. One of them opts out explicitly, so it still proves that a private proof offers no publication approval. SQL, privilege and Deno suites were not run because no file they cover changed. Not checked: hosted, Safari, Firefox and real phones.

Next: none for this task. Walkthrough-trust is the remaining walkthrough item. The Founder settled its issuance timing on 2026-12-27 (docs/DECISIONS.md). It needs a migration, which belongs to the integration owner. The first catalog list is approved but not created, see Catalog-draft in TASKS.md.

### Catalog-templates checkpoint · 2026-12-27

Branch `design/action-templates`, base `49fddb6`. **Texts approved by the Founder and merged into dev/reconciliation on 2026-12-27. Not deployed.** src/energy/catalog.json holds the six approved actions, separate from the calculation templates in templates.json, whose SQL tests are unchanged. Client only: no migration, Edge Function, `src/api.tsx` or hosted change.

Verification, local and synthetic only: tsc, `npm test` 26/26, build, PWA check, mocked Chromium 39/39 and demo 16/16 (two new in demo/first-actions.test.mjs). All six definitions were also previewed, published and quoted as a member on a temporary local PostgreSQL 16 with migrations 0001 to 0052, including refusal of a missing confirmation and an excessive quantity. That check is not in tests/, which belongs to the integration owner. Recommended addition: load catalog.json in tests/templates.sql. The full SQL suite was not run.

Next: after JAwL-Test reopens the Founder publishes the wanted actions there.

### Controlled live test on JAwL-Test passed · 2026-12-27

The Founder approved this test and ran it on Windows in Chrome, from a fresh clone of dev/reconciliation at `http://localhost:5173` with the legacy anon key. Results were checked in the database and logs. **The Data API has been on since 05:57 UTC and discovery submissions are on.** Signups are still off, register is not deployed, and JAwLive, main and the published site were not touched.

| Check | Result |
|---|---|
| Guest | Public totals only |
| Founder sign-in | Password, Turnstile and TOTP passed. Members, 14 audit rows and 10 settings versions load, version 10 published |
| Member sign-in | test_member, beside the Founder session |
| Photo | Upload, verify-proof 200, one private discovery, one fingerprint. Nobody else could see it before approval |
| Publication | Approved with a reason. Members see it through photo, guests do not. No points issued |
| Withdrawal | Photo gone from the Spiral and its path is no longer released. The record is kept |
| Recovery | One code used, 200. Old password refused, new one works, a second try with the used code refused with 400 |

Data changed by the test: two identical discovery policies (daily limit 1, from a double click), one discovery with its photo, publication and withdrawal, one notification, three audit rows, one used recovery code and a new test_member password. Settings versions, profiles and the original 14 audit rows still match the baseline. The full snapshot no longer matches, as expected.

This also confirmed TURNSTILE_SECRET and ALLOWED_ORIGIN. That Auth itself enforces CAPTCHA was not tested with a request without a token.

Not covered: registration (RC-I), catalog reports and rewards, wallet transfers, votes, email, other browsers, phones and the published origin.

Findings: RC-I and RC-K to RC-M, built the same day, see above.

### Edge Functions deployed on JAwL-Test · 2026-12-26

After the Founder confirmed both function secrets, localhost in Turnstile, CAPTCHA on, and signups and the Data API off, photo, recover and verify-proof were deployed from `7f77960`, version 1 each. register is not deployed.

- JWT check: off for photo and recover, on for verify-proof. The source read back from Supabase equals the repository in every file.
- Before: all 21 row fingerprints equalled the baseline and the API log showed no exposed schema. After: version 52, 3 accounts, no sessions, and unchanged fingerprints for audit, settings, profiles, recovery codes and rate limits.
- On `7f77960`: 26 app, 39 browser, 13 demo and 10 Deno tests, build and type checks passed.
- **Live replies, run by the Founder with the Data API off (reported 2026-12-27):** empty POST requests gave photo 404, recover 400 `invalid_input`, verify-proof 401 without a session and register 404. photo and recover returned the allowed origin `http://localhost:5173`, so ALLOWED_ORIGIN is correct.
- **Not checked yet:** TURNSTILE_SECRET with a real challenge, a signed-in call to verify-proof, and OPTIONS requests. CAPTCHA and signup state cannot be read from the development environment and rest on the Founder's word.

Next: the controlled test in docs/REOPEN_JAWL_TEST.md, which needs separate approval because it turns the Data API on.

### Edge Functions verified before deployment · 2026-12-25

The Founder approved function settings and deployment of photo, verify-proof and recover, with the Data API and register off. They were deployed on 2026-12-26, see above. Settings, checks and the next live test are in docs/REOPEN_JAWL_TEST.md.

- The source is unchanged since RC-F and contains no Founder-assisted recovery. recover uses only single-use codes.
- Every database function it calls exists on hosted at 0052 with matching arguments and execute permissions.
- The three real entrypoints ran in Deno against a local Supabase stack upgraded with the frozen bundle, with real Auth, Storage and REST. All 42 checks passed, including refusal of everything while REST was stopped. Only the Cloudflare reply was simulated. The hosted gateway JWT check is not covered. Node function tests 15/15 and Deno 10/10 passed.
- **Defect found (RC-I):** username registration fails at 0052 with real Auth. Auth inserts the account before it stores app metadata, and the 0010 guard needs that metadata at insert. Mocked tests missed it. docs/proposals/0053_registration_guard.sql fixed it in a local trial; it is not a migration yet and is not applied.
- Supabase says the legacy anon and service_role keys are deprecated in early 2027. All four functions use them, see RC-J.

### JAwL-Test upgraded to 0052, still CLOSED · 2026-12-25

**Do not repeat the upgrade. Do not reopen anything without the Founder's separate approval.** Next is docs/MAINTENANCE.md section 4, in that order, with register last and Auth signups off.

- **Closing (2026-12-24).** With the Founder's approval, register and recover were deleted (their source matched main at f41ac94), Auth signups and the Data API were turned off and all sessions were revoked. The baseline snapshot was captured afterwards and is held privately.
- **No data backup exists.** The Founder explicitly chose to upgrade without one. docs/schema/jawl-test-0006 holds the old structure only, and ops/backup_0006.ps1 was never run on Windows or against hosted.
- **Upgrade.** Right before it, the snapshot equalled the baseline and no function was deployed. The bundle was loaded in 24 pieces into a temporary table and run once, in one transaction, after its SHA-256 matched `2eff2b24ec1532d8529d8b9b1d5220daf0eeaa2792bf0e055d1c5584f08ebdb6`. The temporary table and its schema were then deleted.
- **Checks afterwards.** The snapshot is identical to the baseline in all 39 rows and the total. Postflight, additions and reconcile passed. The security advisor reports no function search_path warning. It lists ten tables with row security and no policy, which only functions may read, and leaked-password protection being off.
- **Privileges.** Guest and member privileges equal tests/expected_privileges.txt. service_role has less than that file: only truncate on the 14 old tables, no execute on eight internal functions, and none on 16 functions meant for signed-in members. The functions that the Edge Functions call are granted as expected.

Not covered on hosted: Edge Functions, sign-in, Storage uploads, Turnstile and the smoke plan. All need the project reopened.

### Hosted read-only check · JAwL-Test · 2026-12-23

With the Founder's approval, status, preflight_0006, reconcile and snapshot_0006 ran on JAwL-Test. Nothing was changed. Status and preflight passed at version 6, and no balance differs from the ledger. This is not the baseline, which must be captured after access is closed. The SQL connector shows only the last result of a file with several queries, so use psql to record the full reconcile output.

Hosted differs from the local rehearsal in one way: service_role has only truncate, references, trigger and maintain on the 14 old tables, not select, insert, update or delete. With that difference, all 14 hosted structure digests were reproduced locally. No Edge Function reads tables directly. Under the hosted grants the bundle applied, service_role could execute all six functions the Edge Functions need, and five of six SQL suites passed. The privileges suite reported only those 14 service_role lines. Hosted later showed those 14 differences and 24 function differences, see the upgrade entry above.

### RC-F frozen bundle · 2026-12-23

Verified commit `99e559a825310ed5a6fb7860f9e7f8fa38712038`, from a fresh clone. UPGRADE_FROM_0006.sql SHA-256 `2eff2b24ec1532d8529d8b9b1d5220daf0eeaa2792bf0e055d1c5584f08ebdb6`. The earlier package digest b3448003 is obsolete. Every step of tests/verify.sh passed, run in parallel groups: 26 Node, build, PWA, six SQL suites, 38 mocked Chromium, 10 demo and 10 Deno tests. One demo test first hit a 5-second page timeout while other suites and the Supabase stack were running; the demo suite then passed three times on its own. The documented restore and this bundle also passed on the local Supabase stack. Later commits must leave the bundle digest unchanged or repeat RC-F. Next is the Founder's decision on the hosted steps in docs/MAINTENANCE.md.

### RC-D and RC-A comparison and maintenance · 2026-12-23

Rehearsed on a disposable local Supabase stack (PostgreSQL 17.12, real Auth, Storage and REST, non-superuser postgres role) with three synthetic accounts created through Auth. The bundle applied, the protected snapshot was identical, additions, postflight, privilege and search_path rules passed, and sign-in worked afterwards. Storage refused a pending member, a wrong path and a guest, and accepted an active member. A CLI export restored into an empty stack matched the baseline only with ops/restore_prepare.sql, and that copy upgraded cleanly. Not covered: Edge Functions, Turnstile and dashboard switches. The local Auth and Storage versions may differ from hosted. No hosted access.

### RC-C Edge Function access · 2026-12-23

Added supabase/functions/photo/limit.js, a per-minute limit in the photo handler and the access table in docs/SECURITY.md. No migration. Every step of tests/verify.sh passed on this code, run in parallel groups instead of through the script: 26 Node, build, PWA, all five SQL suites, unchanged privilege snapshot, 38 mocked Chromium, 10 demo and 10 Deno tests. The real JWT gateway, limits and proxy remain unverified on hosted (U6, A7). No hosted access.

### RC-B search_path · 2026-12-23

Added 0052 and tests/search_path.sql, and extended status, postflight, package, SETUP and the runbooks. On PostgreSQL 17.12 tests/run.sh (both populated 0006 histories, fresh install, encrypted restore), discovery, migration_order, independent_review and privileges passed, with no privilege snapshot difference. Negative checks confirmed that postflight rejects a function pinned to public alone and that the behavior test then fails. No client or Edge change. No hosted access.

### Walkthrough-recipient checkpoint · 2026-12-21

Founder-approved recipient discovery from docs/DECISIONS.md is implemented without changing transfers or balances. Migration **0051** replaces the exact-username lookup with case-insensitive literal substring matching on active peers' usernames and display names in the same community. It excludes self and returns at most five names, usernames and transfer IDs, with no balance, email or other profile fields. Queries shorter than three or longer than 40 characters return no results. Private counters limit each active searcher to 20 searches per minute and 100 per UTC day; they store counts only, never the query. Concurrent increments use a keyed database upsert. The matching wallet client now requires an explicit result selection before the existing amount and confirmation step. The local synthetic demo mirrors the limits and persists counters without resetting old demo state. A display name is searched as stored; the demo's English identity-picker alias is not a separate production profile field.

Verification on synthetic data only: `npm test` **26/26**, demo lifecycle **10/10**, `npm run build` passed (existing large bundle warning), full mocked Chromium **38/38** including explicit selection and lost-receipt retry. Dockerized PostgreSQL 17 fresh 0001–0051 plus wallet SQL passed; `tests/run.sh` passed including populated 0006 upgrade, both version-6 histories, fresh installation, dump/restore and postflight; `tests/migration_order.sh` rejected skips, duplicate, swap, tail and replay with original fingerprints intact; `tests/independent_review.sh` passed; `tests/privileges.sh` found **no privilege snapshot difference**. The final daily-cap assertion in `tests/wallet.sql` also passed in the focused SQL rerun. No hosted Supabase or Founder's Windows environment was accessed.

Changed: `supabase/migrations/0051_recipient_search.sql`, `src/wallet/Wallet.tsx`, `src/i18n.ts`, `src/style.css`, `demo/wallet.mjs`, `tests/{wallet.sql,demo-wallet.test.mjs,browser/auth.spec.ts}`, upgrade guards and the linked owner, release, migration, smoke and handover documents. No Edge Function changed. For isolated hosted rehearsal, follow C3a in SMOKE_TESTS.md after the guarded 0006–0051 upgrade and matching client update; obtain separate approval before any hosted operation. The exact Windows currency-rate provenance and Founder visual feedback remain open from the previous checkpoint. No task claim or migration reservation remains; next free number **0052** after remote check. Do not start recovery work owned by Claude.

### Visual-redesign-2 checkpoint · 2026-12-21

Starting at `99cc631`, inspected the three Founder-provided reference images: the original green application (primary visual direction), the JAwL Founder dashboard mockup, and the JAwL member/reporting mockup. Refined only the shared shell, Founder operations and member reporting presentation. The app now uses a compact cream/green workspace, local SVG tab icons with Founder custom icons retained, a true mobile bottom bar, active-first review queues in two mobile or three desktop columns, clearer report fields, a mandatory photo input and distinct physical-joule versus JAwL estimate figures. The existing Founder-controlled appearance and dark mode remain. No data, approval, accounting, privacy or hosted behavior was changed.

Real browser inspection found a regression in the first CSS pass: nested Founder Studio preview tabs inherited the fixed mobile navigation and covered a real report action. Scoping the rule to the app's top-level tabs resolved it. The previously failing focused browser cases passed 3/3 and the full isolated Chromium suite passed **38/38**. `npm test` passed **26/26**; local demo lifecycle tests passed **10/10**; `npm run build` passed. Actual local demo Chromium checks passed **10/10** across Founder/member, Hebrew RTL/English LTR, 1365px/390px and Hebrew 360px, with no page errors or horizontal overflow. A separate real UI interaction calculated **5,040,000 J / 2,520 JAwL** from a catalog action and showed the required proof input. Dark mobile screenshots and keyboard focus were inspected. These are local/synthetic or mocked checks, **not hosted Supabase verification**.

See `docs/VISUAL_ACCEPTANCE.md` and its before/after screenshots in `docs/screenshots/visual-redesign-final/`. Self-review is **83/100**, below the requested 85 target, primarily because the references' dimensional illustration language and richer action photography have not been reproduced. Founder visual approval is pending. The prior tracked screenshots in `docs/screenshots/` remain historical; only the new subdirectory contains this pass. The unexplained Windows persisted currency change remains unresolved and untouched.

Affected source: `src/configuration/Navigation.tsx`, `src/energy/Designer.tsx`, `src/founder/Operations.tsx`, `src/style.css`; documentation and screenshots as above. No migration reserved; next available number is **0051**, subject to remote claim check. Next developer: check Founder feedback first; if authorized, improve fidelity in a separate bounded visual pass without changing functional contracts. Recheck the exact Windows persisted currency audit separately when the Founder can supply it. Claim released; no WIP branch needed. No hosted access, deployment or main change.

### Approved visual redesign checkpoint · 2026-12-21

Applied the Founder-provided JAwL mobile mockup as a visual direction to member Report and the MFA-gated Founder operational dashboard. Added warm cream and green work surfaces, purposeful leaf and queue icons, compact mobile composition, stronger balance and physical-joule hierarchy, and priority styling for actionable queues. The report still exposes the real catalog form, Discovery and history. The dashboard still links individual records, with empty queues visible. Shared tokens derive from the Founder palette and retain dark mode. The original Studio, branding controls and configuration remain.

The mockup's carbon statistic, marketing phrases, illustration-dependent action, optional-proof implication and unapproved personal greeting were excluded. Existing wallet values and approved joule totals come from `my_wallet`; no invented metrics or copy were added. The secondary inspiration image was not present in the supplied workspace; the provided JAwL mockup was the primary reference. The separate content, research-priority and recovery-boundary decisions are in docs/DECISIONS.md. The original specification remains unchanged.

Screenshots: before `docs/screenshots/before-{yael,noa}-{he-1365,en-390}.png`; after `docs/screenshots/{yael,noa}-{he,en}-{1365,390}.png`; dark mobile `docs/screenshots/yael-he-dark-390.png` and `noa-en-dark-390.png`. All images use synthetic local demo state. No state reset or hosted access occurred. Existing unexplained Windows rate change remains open.

Verification: production build passed with the pre-existing large-chunk warning; Node tests 26/26; local real-UI demo lifecycle 10/10. Desktop/mobile Hebrew RTL and English LTR screenshots were inspected; no page errors or horizontal overflow. Dark mobile screenshots and keyboard focus were inspected. The full mocked Chromium suite passed 38/38 on its final isolated run. An earlier concurrent run timed out in one action-builder case; that case passed 1/1 alone and in the final full run. Keyboard focus and the existing color-contrast browser assertion passed. Changed source: `src/member/Home.tsx`, `src/member/ReportSummary.tsx`, `src/founder/Operations.tsx`, `src/style.css`, and demo-only `demo/boot.js`; decisions and handover files plus screenshots were updated. Remaining limitation: the local mockup source image was available in the conversation, but the secondary inspiration image was not present as a file; new environmental photographs and claims were deliberately excluded. Next work depends on Founder visual review; do not redesign other screens under this claim. No migration, next free 0051 after checking remote claims.

### Visual review checkpoint · 2026-12-20

Scope: two screens only. Member Report opens the existing catalog estimate form immediately, beside Discovery and report history. MFA-authorized Founder home opens an operational dashboard with pending reports, consented photo requests, energy decisions, clarification replies, proposals and membership requests. Queue links open their matching review detail, including asynchronously loaded energy records. Studio, accounting, privacy and approval paths remain in place. The clean light layout uses the existing palette and dark mode, wider desktop workspace, responsive columns and bilingual labels.

**Phase 1 findings.** The local preserved synthetic state has immutable currency versions 1 (1,000 J/JAwL) and 2 (2,000 J/JAwL, dated 2026-12-20T06:28:19.348Z). The second rate is a persisted publication, not a seed default; the exact Windows file is unavailable, so the source of that Windows change is unresolved. No rate or demo state was reset or edited. The real Chromium demo interface accepted two sequential independent assessments from the same pending photograph; the behavior is now a regression case. The older Studio action estimate still agrees for Founder and member in the real interface (36,000 J and 36 JAwL), and the named-field action passed both roles at 10,080,000 J and 10,080 JAwL in the previous checkpoint.

**Verification.** `npm test`: 26/26 passed. `npm run build`: passed (existing 500 kB chunk warning). Mocked Chromium suite: 37/38 passed on the initial full run; the remaining test had an outdated assumption that the review queue remained visible after opening Report. Its navigation step was updated; the focused rerun passed 1/1 and the final full run passed 38/38. Disposable real-interface walkthrough: 10/10 cases passed, including the second assessment and independent estimate checks. Four desktop/mobile Hebrew RTL and English LTR demo browser checks passed with no page errors or horizontal overflow; the Founder queue link opened the matching record. Screenshots: `docs/screenshots/yael-he-1365.png`, `yael-en-390.png`, `noa-he-1365.png`, `noa-en-390.png`. No hosted tests ran.

**Remaining.** Founder must review the two screens visually. Native Windows persisted-state rate provenance requires the original synthetic state or publication audit record; do not reset it. Queue counts show up to the first 20 records per type, and clarification replies use the first 100 assessments. The remaining walkthrough UX tasks stay in TASKS. No migration reserved; next free number 0051 after checking remote claims. No hosted or main changes.

### Functional blocker handover · base 51a1d31 · 2026-12-20

The reproduction used Chromium with the real SDK and localhost adapter. Stock fresh templates, a two-hour LED estimate and a small JPEG worked. The stock estimates also worked on a copy of an older, populated synthetic workspace file. The exact Windows state, browser and original images were unavailable. The following cases were independently reproduced on the unchanged 51a1d31 code.

| Walkthrough finding | Before | Verified repair |
|---|---|---|
| Founder and member estimates | A real 34ec301 Studio publication had per-report cap 500 and daily cap 50. Both roles received `Invalid action reward limits` for one valid hour. The adapter applied reusable-policy ordering to legacy standalone actions. It also rejected SQL-compatible field names such as `cycles` and `power`. | Both roles see 36,000 J and 36 JAwL on the original action, and 10,080,000 J and 10,080 JAwL on the named-field action. A 72 JAwL approval against the 50 daily cap still fails with the report pending. Results appear at the calculate control with bilingual progress, ranges and validation feedback. |
| Valid Discovery photograph rejected | A detailed synthetic image passed the browser converter, but the multipart request exceeded the demo's 2,200,000-byte ceiling. The UI reported a generic image error. Old receipts also counted toward a lifetime limit of 12. | The adapter enforces the same 5 MiB processed-photo limit as the frontend, with bounded multipart overhead. The browser submits the large photo. Existing proofs stay intact. Quotas use the UTC day with conservative dating of old unmatched receipts. A decoding failure and two valid images refused for quota now produce different, actionable messages. |
| Two estimates selected and final energy decision disabled | With two sources, 30,000 J and all five explanation fields complete, the proof inspection prerequisite still blocked confirmation. Selecting sources did not inspect the proof. | The outstanding prerequisite appears beside confirmation and opens the proof. After decoding and closing it, the UI records one final decision using both sources and a reward of 30 JAwL at the original rate. A receipt remains visible after the item leaves the queue. |
| Selected button text disappeared | Computed foreground and background matched on the selected guided step. Contrast was 1:1 with keyboard focus. | The selected label passes the 4.5:1 contrast assertion with keyboard focus in both dark and light modes. |

The old browser suite supplied calculation responses through Playwright routes. The prior HTTP lifecycle posted directly with a small synthetic JPEG, and its legacy state covered transfers and settings. Neither covered an action published by an older Studio, real browser-sized multipart uploads, selected-step contrast or the unexplained proof gate. The retained real-UI tests now run inside `tests/verify.sh`. The backend SQL already permitted independent action limits and named fields. No hosted defect was established.

Files touched include the demo catalog and upload adapters, shared Designer, Reports and EnergyReview controls, translations and CSS, the frozen Studio fixture, browser and quota regressions, verification runner and walkthrough documentation. The original 85 spec sections are preserved. The Founder’s new product directions are recorded in the appended spec addendum, decisions and roadmap only.

**Local verification.** Seven real-UI cases failed against the unchanged baseline (five walkthrough cases and both roles using the genuine 34ec301 publication). The final demo run passed all 8 Chromium cases and the HTTP restart lifecycle. The combined verifier passed the production build, PWA check, disposable PostgreSQL suites, guarded populated upgrade, migration ordering, unchanged privilege snapshot, 38 mocked Chromium tests, Deno checks and 8 Deno tests. Its Node phase passed 25 tests; after adding the over-limit check, the final Node rerun passed 26/26. No hosted service was accessed.

**Resume after Founder review.** Use the Windows commands and repeated-check section of [the Hebrew walkthrough](docs/FOUNDER_WALKTHROUGH_HE.md). If a stock walkthrough still fails, record the browser version, action/version, displayed unit and values, gate or exact feedback and the synthetic photo type and size. Native Windows verification remains pending. The next authorized implementation scope must follow Founder review. No migration reserved, next free number 0051 after checking claims. Preserve Claude's recovery v2 assignment.

### Shared handover · 2026-12-19

- Fetch dev/reconciliation and fast-forward only. Inspect git diff --stat 76b21b0..HEAD. Recovery review 7df68b0 preserves the separate unintegrated Claude WIP 9e02a95. Never replay it or 0036. See docs/proposals/recovery-review-19.md.
- Claude’s client patch was reconciled at 82b2312. Shared proof quotas are in 83275e3 and 0414a09. Pixel verification and cross-path admission are in b5e36c5, 926ad44 and d0c90f7. Private assessment history and controls are in cd60cd5 and f35f07b. Check the restore protections in 63a087e and the UX fixes in f4a3ab5 and 29f3d22.
- Claude’s 0036 recovery package was integrated at 6c92484, including the supplied SQL and recovery tests. Local verification passed. Never replay the old 0036 WIP. Claude retains follow-up ownership. Hosted recovery, rotation limits and revocation still need controlled verification.
- Migrations through 0050 are committed. There are no outstanding Codex reservations. Claim 0051 in TASKS.md only after checking remote claims. Antigravity owns UX regression tests on a separate branch. Avoid overlapping recovery or editing applied migrations.
- Discovery intake defaults off. 0037 handles private photo plus description and consent. 0038 separates Founder publication from rewards, keeps one Spiral key and supports bilingual pending states. 0039 accepts multiple estimates and questions without ledger access. 0040 freezes Founder decisions, policy and original issuance. 0041 links an approved example to a private inactive draft through manual formula mapping. 0042 preserves original joules, credit and vote snapshots when correcting rewards.
- Local verification completed. Re-run sh tests/verify.sh per docs/TESTING.md after changes. The build reports a main bundle over 500 kB. Both report paths require the verify-proof function with JWT verification. 0044 enforces exact decoded image uniqueness for newly verified proofs. Legacy images and visually similar edits still need review. On a future assignment review §§33–35 and catalog_rewards before designing separate action scheduling. Keep pending submissions on their pinned action versions. Extend unit coverage separately for custom units and implicit constants. Keep Gemini research excluded.
- Hosted checks B46–B50 and OD1–OD10, PostgREST relations and MFA, real Edge and Storage access, populated backup restore and upgrade rehearsal remain pending explicit Founder approval. No live changes. A packaged source candidate is only for rehearsal.

### Founder-approved discovery extension · OD0

Read the 15-point decision in docs/DECISIONS.md and the additions in docs/SPEC.md. OD1 read contract and OD2 private discovery storage are complete. OD2-client provides intake. OD3-client connects the publication queue. OD4 connects participation settings and submissions. OD5-client connects Founder review. OD6-client connects safe Designer promotion. Smoke OD1–OD10 remain pending.

### Recovery checkpoint disposition

Claude completed A2 using d99076f as the starting point. The integrated source supersedes the earlier e3a12ff WIP, the first patch snapshot 0d47245 on wip/integrate-claude-a7c7577 and the instructions below. Do not replay any of them. Further recovery work remains with Claude. The server rejects rotation with "try later" once 40 codes have retired during the preceding hour. A2-client now distinguishes refused rotations from ambiguous failures.

### Interrupted 0036 checkpoint · historical only

- Draft file list from git diff 7515e4f..d99076f includes supabase/migrations/0036_recovery_notices.sql, src/i18n.ts, tests/recovery.sql, tests/review.sql, ops/package.py, ops/postflight.sql, ops/status.sql, AGENTS.md, PROGRESS.md, README.md, SETUP.md, SMOKE_TESTS.md and docs/{BACKUP,DATA_MODEL,MIGRATIONS,RELEASE_CANDIDATE}.md.
- The draft preserves old code hashes as invalidated during owner-only Founder reassignment, revokes both logins’ sessions, serializes code changes and adds private bilingual notices. Code consumption occurs before the separate Edge password change. The notice cannot promise a password change succeeded.
- Local synthetic verification at interruption passed 15 Node tests, build, PWA, PostgreSQL including populated upgrade and recovery scenarios, migration order, independent review and unchanged privilege snapshot. Mock Chromium failed at tests/browser/auth.spec.ts line 1069 (unconfigured email and Google). The checkout changed mid-run during preservation, so repeat the entire browser suite on a fixed revision before diagnosing. Browser completion and Deno checks remain pending. No hosted checks, package or approval for 0036.
- Claude only — resume A2-recovery-audit on dev with the current base SHA. Inspect git diff 7515e4f..d99076f and intervening work. Apply git cherry-pick -n d99076f on a clean development checkout, retaining this newer handover in PROGRESS.md if it conflicts. Do not replace the current roadmap or replay older WIP. Verify the 0036 slot is still free first.
- Review locking, reserved aliases and replacement identity checks, confirm both old sessions fail and a fresh MFA login works. Assert exact failure reasons and recipient isolation. Add explicit 0036 cases to SMOKE_TESTS.md, docs/MIGRATIONS.md and the docs/RELEASE_CANDIDATE.md matrix. The WIP has version bumps only in those guides. Check backup, postflight and package bounds. Run sh tests/verify.sh per docs/TESTING.md and review all permission changes. Update the three handover files, commit and push dev only after verification.
- Keep Founder-assisted member recovery and orphan disposition separate pending proof and retention decisions in docs/proposals. Never delete accounts. Real Auth session behavior requires separately authorized isolated testing. No deployment or hosted changes. Resume D1-extension personal photo filtering after this checkpoint.

## Demo-final-verification · based on 0c024f9

Verified the simulated lifecycle through a repeatable loopback HTTP test with disposable on-disk legacy state, real JPEG bytes, rate pinning, Discovery promotion, transfer replay, corrections, vote snapshots, scheduled publication on restart and consent withdrawal. Actual local Chromium also passed scheduled draft cancellation and reusable reward preview and save. Full tests/verify.sh passed with 24 Node tests, production build, PWA check, isolated SQL and migration and privilege suites, 38 browser tests, Deno checks and 8 Deno tests. Added docs/FOUNDER_WALKTHROUGH_HE.md with Windows update and all demo workflows. Linux verification only. Hosted verification and native Windows visual review remain open.

All four claims released. Use the Hebrew Founder walkthrough. Existing Windows state upgrades without reset. No migration used. Keep recovery v2 with Claude. No hosted changes.

## Demo-walkthrough-ui · based on a6e8e0e

Added three-step guided editing to the existing advanced action designer, with bilingual step labels and accessible current-step feedback. Added two staged Spiral images covering shading and water reuse. Production build passed. Focused Chromium mobile appearance and Spiral interaction passed, and the guided mobile RTL and advanced-mode regression passed after scoping its checkbox locator.

Claim released. Next milestone is independent local HTTP lifecycle and restart verification plus the Hebrew walkthrough. No hosted changes.

## Demo-discovery-advanced · based on ef9055a

Implemented Discovery promotion with exact sample matching, private inactive drafts and publication through the normal action editor. Added single reasoned correction debits for catalog and Discovery rewards with replay protection, sufficient balance checks and preserved vote snapshots. Verified moderation visibility, linked estimate revisions and contributor replies. Passed 24 Node tests and focused Chromium promotion, moderation and reward correction regressions.

Claim released. Next milestone is guided builder and Spiral usability. No hosted changes.

## Demo-studio-complete · based on 380f20e

Connected scheduled Studio publication, cancellation and history, and versioned reusable catalog reward policies to the demo store. The local timer catches due drafts after restart and a later Studio save supersedes the prior schedule. Bound terms and submission conversions stay pinned, with per-approval and UTC day and week limits. Passed 23 Node tests and two focused Playwright tests.

Claim released. Next milestone is advanced Discovery and corrections. No hosted changes.

## Demo-usability · based on 7e93b10

Organized Founder controls into linked sections, widened the desktop workspace, improved bilingual text direction and localized the readable demo identity picker. Wallet 90c70b4, governance 14b5efd, Studio 5b8f795 and personal account 1e5434e are pushed milestones. Full tests/verify.sh passed with 21 Node tests, build, PWA, all isolated SQL suites, 37 Chromium tests, Deno check and 8 Deno photo tests. Separate local walkthroughs verified Studio to member publication, account profile, transfer and frozen vote, notification read state, and restart persistence. Checked Founder jumps and desktop width at 1440px and no horizontal overflow at 360px. Windows native dropdown appearance remains for Founder review. Supersedes WIP 5db9848.

All five claims released. Use the Founder checklist in docs/INTERACTIVE_DEMO_PLAN.md. Next migration remains 0051 after checking reservations. No hosted changes.

## Demo-account · based on 5964654

Added an Account photo section using the existing report and Discovery histories, consent-filtered read-only profile cards, private persistent notifications, two staged Spiral photographs and explicit selector option contrast. Passed 21 npm tests and build. Local browser exercised member profile, account navigation, proposal and voting flow, transfer and notification read persistence. Native Windows dropdown rendering still needs Founder recheck.

Claim released. Next milestone is Founder organization, wider desktop layout and bilingual polish. No hosted changes.

## Demo-studio · based on c8d3091

Added editable demo Currency Policy with versioning, conversion previews and confirmation, plus persistent catalog drafts, previews and publication. Reports and Discoveries pin the submission rate and catalog reports preserve their action definition. Verified 20 npm tests, build, two focused Chromium regressions and a live local Founder-to-member browser walkthrough with zero external requests.

Claim released. Next milestone is the personal gallery, profiles, notifications and Spiral. No hosted changes.

## Demo-governance · based on d9d1ce7

Added seeded bilingual proposals and the local proposal lifecycle with private drafts, Founder publication, frozen linear, earned, equal and square-root weights, voting deadlines, results and implementation status. The seed includes open and closed votes. Passed 19 npm tests and two focused Chromium governance regressions.

Claim released. Next milestone is interactive Currency Policy and catalog authoring. No hosted changes.

## Demo-wallet · based on 1f3283a

Added persistent demo transfers with integer thousandths, exact recipient lookup, balance checks, single receipt on replay and bilingual counterparty history. Existing reports and discoveries still determine earned rewards. Passed 18 npm tests, the build and the focused Chromium lost-receipt test.

Claim released. Next milestone is demo community governance. No hosted changes.

## Demo-discovery · based on d47af7b

Completed the isolated Open Discovery lifecycle with photo intake, independent consent-gated publication, peer estimates and questions, contributor replies and final energy decisions. Seeded a bilingual drying-rack example automatically alongside existing state. Shared wallet and Spiral derive Discovery credits from final decisions and retain the previous catalog reports. Demo currency is pinned at the existing 1000 J per JAwL seed. The guest photo viewer now displays pending or final assessment status when the response carries it. Passed 17 npm tests, build, three focused Playwright regressions and a complete local Chromium walkthrough with zero external requests. Restart checks retained Yael at 117 and Daniel at 27 with one Discovery receipt. Undetermined and duplicate approvals covered in focused tests. WIP 7d21323 superseded.

Claim released. Next demo milestone is transfers and governance. Currency Policy editing and outgoing notices remain separate demo work. No migration used. Windows update preserves the local state file. No hosted changes.

## Demo-report · based on 8080d42

Completed the interactive catalog reporting lifecycle using the existing application UI and new demo-only handlers. Recorded Founder Windows QA and triage in docs/INTERACTIVE_DEMO_PLAN.md. Seeded Workshop LED, calculation, private photo upload, member history, Founder proof review, idempotent approval, wallet credit, consent-gated Spiral and withdrawal persist locally alongside Studio versions. Fixed demo selector contrast. All 16 npm tests and production build passed. Chromium covered role switching, reporting and public photo approval with zero external requests. Local API checks confirmed the 117 JAwL balance, single receipt and photo survived a Vite process restart. Windows selector recheck pending. Supersedes WIP 91c1235.

Claim released. Next demo milestone is Open Discovery submissions and assessments against the same local state. No migration used. Check reservations before using schema 0051. No hosted changes.

## Demo-start · based on 40e54af

Implemented the isolated local demo shell with all six synthetic identities, the real bilingual Spiral and Studio, versioned disk persistence, seeded wallet reads and a reset button. Launch with npm run demo. Source in demo/ and Windows walkthrough in docs/INTERACTIVE_DEMO_PLAN.md. Passed npm test, production build and focused Chromium walkthrough for roles, two directions, gallery visibility, Studio and reset, with zero external browser requests. Verified persistence across two separate Vite processes using local API calls. Windows command syntax was reviewed and runtime was exercised on Linux. Unsupported workflow mutations remain local errors. Supersedes WIP d113e8e.

Claim released. Next demo milestone is catalog reporting, private proof and Founder approval. No migration used. Next schema migration remains 0051 after checking reservations. No hosted changes.

## Pilot-readiness · based on 8ac2d6a

Added [docs/PILOT_READINESS.md](docs/PILOT_READINESS.md) covering the synthetic walkthrough, hosted gates, deferred scope and guarded upgrade from 0006 to 0050. Implementation remains at 370be95. Documentation only. Checked seven sections, internal links and three Playwright filters. Two focused mocked Chromium checks passed for branded draft publication and wallet retry. Windows Inspector steps and hosted flows were not run. No full suite or package generated.

Claim released. Next migration 0051 free after rechecking. Start with the local walkthrough. A4-live isolated recovery rehearsal requires separate approval. No hosted changes.

## B1-schedule · based on 94d29c8

Added bilingual scheduled publication of saved Studio settings and content in 0050 with preview, UTC confirmation, cancellation, Founder MFA, revalidation and audited history. Based on verified a6e2290 and claim 94d29c8. Studio, Schedule, i18n, tests/schedule.sql, browser tests, privilege baseline and upgrade checks updated. One pending entry per community. New versions supersede it. Currency and action policies excluded. Local tests/verify.sh passed including 37 mocked browser and 8 Deno tests, build, PWA, SQL and upgrade guards. Repeated tests/run.sh after moving the optional setup script to supabase/optional/studio_timer.sql. The registry was simulated and the owner function executed directly. Real pg_cron timing and hosted B50 remain untested. WIP wip/b1-schedule-94d29c8 at 4a13b20 superseded.

Claim released. Migration 0051 free after rechecking. After separate authorization follow docs/MIGRATIONS.md for timer setup and B50 in isolation. Otherwise resume B1-extension layout blocks on request. No hosted changes.

## Global-rate · based on 767551e

Implemented bilingual Currency Policy in 0049 with Founder MFA, preview, confirmation and immutable conversion versions pinned on both submission paths. CurrencyPolicy, Founder, Designer, CatalogRewards, Reports, EnergyReview and i18n now separate global conversion from action and Discovery limits. Initial rate 1,000 J per JAwL. Legacy reports retain their definition. Older pending Discovery had no rate snapshot, so migration freezes the last available Discovery rate or 1,000 if unset. No change to original SPEC, historical awards, physical measurements, balances or votes. WIP 731f6ff superseded. Local tests/verify.sh passed including SQL, populated upgrade, races, privilege review, build, PWA, 36 mocked Chromium and 8 Deno tests. Repeated migration_order, discovery and run after final ops/postflight.sql guards. Hosted B49 and real PostgREST joins remain pending. See docs/ADMIN_GUIDE.md, API, migrations and release instructions.

Codex released. Stop here per Founder. Next migration 0050 free after checking claims. On authorization resume B2-extension unit algebra. No scheduled currency changes or overrides. No hosted changes.

## B2-policy · based on 6467c79

Added independent catalog reward versions in 0048 with MFA, exact preview confirmation, rounding and per-action, daily and weekly caps. CatalogRewards, Designer, RewardLimits and i18n support Hebrew and English. Explicit binding copies a policy into an action version. Per-member windows span versions of that action. Existing inline terms, discovery rules, approvals and physical joules remain unchanged. Multipliers stay off. Full tests/verify.sh passed including 15 Node tests, build, PWA, PostgreSQL, upgrade, restore, concurrent saves, privilege checks, 35 mocked Chromium tests, four Edge checks and eight photo tests. tests/catalog_rewards.sql compares reports, balances, ledger and frozen votes and verifies old pending approvals. Three authenticated grants reviewed in docs/proposals. WIP 15d9a6c on wip/b2-policy-6467c79 superseded. Hosted B48 pending approval.

Stopped at the requested milestone. Claim released. Next migration 0049 free. No hosted changes.

## B2-dimensions · based on d4000b9

Added automatic unit checks to Founder previews and new versions in 0047 with bilingual Designer feedback. Existing estimate and approval functions are unchanged. The supported subset covers compatibility, comparisons, branches, common conversions and matching energy ratios. Plain constants, implicit factors and custom unit semantics still need review. Tests in dimensions.sql, sources.sql, templates.sql and browser/auth.spec.ts passed alongside local database, upgrade, restore, independent review, discovery, unchanged privileges, 15 Node tests, build, PWA and 34 mocked Chromium tests. No Edge changes. Hosted B47 pending approval. WIP dcfeecd superseded. Claude recovery WIP 9e02a95 remains separate.

Codex released at requested checkpoint. Next B2 reward policy design. Migration 0048 free. No hosted changes.

## A2-review19 · based on 9bc6a41

Reviewed Claude’s recovery draft and added permanent interruption procedures in AGENTS.md. Preserved unnumbered WIP 9e02a95 on wip/claude-assisted-76b21b0. Six handler mocks, 39 local SQL checks and three concurrency scenarios passed with limitations in docs/proposals/recovery-review-19.md. No runtime integration because the Founder receives a reset secret. Existing 0036 and A2-client remain unchanged.

Next B2 dimensional checks. Migration 0047 free. No hosted changes.

## B2-conditional-ui · based on 8be257e

Connected bilingual visual comparisons and two result branches to Designer, protected coefficient references and rendered shared formula summaries. Full tests/verify.sh passed with 15 Node tests, production build and PWA, PostgreSQL, encrypted restore, concurrency, migration ordering, independent review, privileges, 33 mocked Chromium tests, four Edge type checks and eight photo tests. Supersedes WIP 2eafe47. Hosted B46 remains pending. Unit compatibility is still a manual review.

Codex released. Next B2 unit validation. Migration 0047 free. No hosted changes.

## B2-condition · based on e642797

Added 0046 for strict, inclusive and equality comparisons with two validated result expressions. Local PostgreSQL, migration order, unchanged privileges, independent review and discovery passed. Tests in tests/conditions.sql cover thresholds, historical versions, hidden invalid operations, overflow, missing coefficients and variables. Deploy matching UI before publishing these formulas.

Next Designer conditional controls. Free migration 0047. No hosted changes.

## QA-mfa · based on 38d1d92

Added a bilingual explicit authenticator label, numeric direction and one-time-code hint in Founder.tsx and i18n. Temporary mocked Chromium checks confirmed the field went from zero to one associated labels. Full tests/verify.sh passed through 0045 including 32 Chromium and eight Deno tests.

Next B2 conditional formulas. Migration 0046 free. No hosted changes.

## OD7-restore · based on 7047d9d

Extended postflight and the encrypted local restore comparison to private proof receipts and Storage revision binding. Database and discovery suites passed, including rollback of a simulated mismatched version. Source and restored fixtures each had one receipt and one fingerprint claim. Hosted backup and restore remain pending.

Next Founder MFA label. Migration 0046 free. No hosted changes.

## OD4-interface · based on a7d3992

Added bilingual revision forms, contributor answers, MFA hide and restore controls and read-only history after decisions. Assessment, Discovery, EnergyReview, Spiral and i18n updated. Node 15, build, PWA, database, order, independent review and privilege checks passed. First browser run timed out when the test closed a proof before loading. After requiring image decoding all 32 Chromium tests passed, followed by four Edge checks and eight photo tests. Supersedes WIP b030981. Hosted OD8–OD10 pending.

Next OD7 restore coverage. Free migration 0046. No hosted changes.

## OD4-dialogue · based on ccd7d91

Added 0045 for private contributor answers, immutable linked revisions and audited Founder hide or restore. Tests in tests/discovery/dialogue.sql cover six concurrent identical replies, immutable history, denied access, source exclusion and quota enforcement. Local discovery, database, order, independent review and privileges passed. Six authenticated grants reviewed in docs/proposals.

Next OD4 interface. Migration 0046 free. No hosted changes.

## QA-current · based on 6970cb4

Fixed mirrored thresholds, narrow metrics, control labels and CRLF workflow parsing after reproducing on d0c90f7. At 360px metrics widened from 64 to 141px and both login controls have explicit labels. Chromium comparisons matched across directions. LF and CRLF checks passed. Node, PWA, build, PostgreSQL, privilege and order checks passed. Chromium 31 of 32 passed initially, combined estimates timed out then passed three consecutive reruns. Four Edge checks and eight Deno tests passed. WIP 115b0bb superseded.

Next OD4. Migration 0045 free. No hosted changes.

## OD3-verify · based on ad94e30

Wired authenticated verify-proof to both upload paths in Reports and updated the four-function upgrade sequence. Verified Deno type checking, eight photo tests, build and two mocked Chromium submission tests. Validate the Storage schema, JWT gateway and private download in OD8 and OD9 before release. Historical fingerprints were not inferred.

Next reproduce outstanding QA findings and continue OD4. Migration 0045 free. No hosted changes.

## OD3-gate · based on 98e4d1c

Required trusted proof receipts for both new submission paths in 0044. Legacy SQL fixtures simulate Edge in tests/stub.sql. Tests/discovery/gate.sql disables the mock and the cross-path race accepts one matching fingerprint. Database, discovery, order, privileges and independent review passed. Two grants reviewed. Keep writes closed pending matching Edge and client.

Next verify-proof and Reports integration. Free migration 0045. No hosted changes.

## OD3-image · based on f300a43

Added internal proofFingerprint to the photo Edge module with bounded JPEG decoding and SHA-256 over dimensions and decoded pixels. All seven Deno photo tests passed. Metadata edits retain identity. Re-encoding or pixel edits may evade exact matching. Submission enforcement requires the next database and Edge steps.

Next reserve 0044 for trusted proof checks. No hosted changes.

## OD3-controls · based on ecacebb

Connected shared daily upload controls to Founder Studio in Hebrew and English. Build and two mocked Chromium tests passed for versioned quota updates and discovery submission. Reproduced deployment.test.mjs failure against a CRLF workflow copy. Pending UX reproduction and CRLF fix remain separate from Antigravity QA.

Next OD3 trusted photo validation. Free migration 0044. No hosted changes.

## OD3-quota · based on ca087d9

Added shared atomic daily proof upload limits in 0043 covering both pathways and unattached uploads. Discovery, migration order, local database, privilege and independent review suites passed. Eight concurrent uploads for one slot yielded one success. See tests/discovery/upload.sql and docs/proposals for both permission changes. Hosted Storage checks pending OD8.

Next Founder upload controls. Free migration 0044. No hosted changes.

## A2-client · based on 21012c4

Integrated Claude’s bilingual rotation refusal message and browser test without replaying 0036. RecoveryCodes and i18n build passed with both mocked recovery code tests.

Next OD3. Free migration 0043. No hosted changes.

## OD5-correction · based on cc8fb97

Extended Founder reward history and one-time downward corrections to discovery credits in 0042. Local database, discovery, migration order, independent review and unchanged privilege snapshot passed. Ten concurrent retries returned one receipt, one debit and one audit with prior earnings preserved. Node tests (15), build and PWA checks passed. All 30 mocked Chromium tests passed, including discovery through Designer promotion. Deno checks and 5 local photo tests passed. WIP 53fe1b4 on wip/discovery-corrections-cc8fb97 is superseded. Do not replay.

Codex released. Next migration 0043 unreserved. No hosted changes.

## OD6-client · based on 3feb43f

Connected bilingual Designer to private approved calculations with manual mapping, required sources, exact preview and separate publication. Production build and three mocked Chromium tests passed for promotion, combined estimates and template regression. See src/energy/Promotion.tsx and docs/ADMIN_GUIDE.md. Check PostgREST filtering in OD6 before release.

Historical reservation for OD5-correction fulfilled by 291f98d. No hosted changes.

## OD6-promotion · based on 3f1e39b

Added guarded 0041 for private, audited promotion to a reproducible inactive draft. Local discovery, database, migration order, privilege and independent review suites passed. Reviewed both authenticated grants in docs/proposals. Upgrade gates now target 0041.

Connect Designer to promotion. Free migration 0042. No hosted changes.

## OD5-client · based on 7d9d28a

Connected Founder reward policy settings, source selection, manual calculation revisions, separate energy outcomes and exact confirmation. EnergyReview, Assessment, Discovery, Founder, i18n, guide and browser fixtures updated. Build and three mocked browser flows passed including a combined revised estimate and exact contributor receipt. Server approval remains authoritative. The client requires proof inspection for approval. Scientific validity and cross-upload duplicates need human checks.

Next OD6. Migration 0041 free. No hosted changes.

## OD5-energy · based on 25103f7

Added 0040 for versioned discovery terms and one immutable decision per discovery. A reasoned decision freezes selected sources, final calculation, measurement and policy. Updated release scripts, postflight, docs, notifications and five reviewed grants. Discovery suite, regression, order, independent races, privileges and build passed. Ten simultaneous approvals gave one credit, one decision audit and one measured total. Tested zero self-award, no policy, stale amounts, undetermined publication and daily cap. Discovery corrections, image deduplication and hosted verification remain open.

Next OD5-client. Next migration 0041. No hosted changes.

## OD4-client · based on 1257bf3

Added Founder participation controls, scientific estimate and information-request forms in the member photo viewer and a private contributor history. Assessment, Discovery, Spiral, Founder, i18n, browser fixtures and guide updated. Build and four mocked browser cases passed including literal HTML text, distinct request IDs and no points input. The main bundle size warning remains. No automated scientific verification.

Next OD5. Migration 0040 free. No hosted changes.

## OD4-assess · based on 1681e96

Added 0039 assessment permissions, scientific proposal validation, separate nonnumeric questions, notification settings and immutable history. Synced ops, runbook, bilingual notice labels, SQL tests and four reviewed authenticated additions. Local discovery tests including concurrent quota contention, catalog/database regression, order, independent review, privileges and build passed. No reward authority. No hosted results.

Next OD4-client, migration 0040 free. No hosted changes.

## OD3-client · based on 9cee93e

Added independent photo review with an inspection gate, contributor-visible reasons and separate private decisions. Safety uses the authenticated ProofViewer for both photo paths. Updated Discovery, ProofViewer, Founder, Safety, i18n, guide and browser tests. Build and four focused browser tests passed. Vite warned of a main chunk over 500 kB. Hosted RLS, anti-join filtering and photo inspection remain unverified.

Next OD4. Next migration 0039. No hosted changes.

## OD3-publication · based on b4ad23e

Added independent MFA photo decisions, private reasons, anonymous guest keys and pending member projections in 0038. Updated API, release and upgrade files. Verified both additions in the privilege snapshot, the database suite, order checks, independent review and discovery tests including guest isolation with cleared JWT, moderator hiding, eight retries and withdrawal racing approval. Moved discovery postflight inside its disposable shell so it executes. No energy or reward from publication. No hosted checks.

Next OD3-client, then OD4. Next migration 0039. No hosted changes.

## OD2-client · based on 1e59c95

Added bilingual opt-in discovery settings, a photo-plus-description form and private history with withdrawal. Discovery, Reports, Home, Founder, i18n, guide and browser tests updated. Build and four focused Chromium flows passed with mocked APIs. Automatic publication and rewards are absent. The server allows optional details, while the quick form currently asks only for description, photo and consent.

Next OD3-publication, reserve 0038. No hosted changes.

## OD2-integration · based on d7e91ba

Integrated guarded migration 0037 for private discoveries, optional unverified measurements, separate withdrawal history and a shared proof registry. Updated ops, release docs, smoke matrix and tests. Reviewed six additive permissions in docs/proposals. Full tests/verify.sh passed including populated 0006 upgrade, populated 0036 report preservation, fresh install, order denial, direct authorization, race tests, 15 Node checks, PWA, build, 25 mocked browser tests, three Deno entrypoints and five image tests. Supersedes c51f625 on wip/discovery-d7e91ba. Discovery defaults off. No photo publication or energy approval yet.

Next OD2-client. Next migration 0038. No hosted changes.

## A2-integrate · based on a7c7577

Integrated Claude’s 0036 recovery history, rotation limit, private notices and owner-only login replacement with matching SQL tests and release guards. Used the first patch from claude-a2-0036.zip based on b71eca0, reconciled smoke A6b–c and shared handovers, and preserved all newer work. The SQL and tests match Claude’s files byte for byte. Full tests/verify.sh passed on 0036 including 15 Node tests, build, PWA, populated 0006 upgrade, replay and order denial, database and concurrency suites, unchanged privileges, 25 mocked Chromium tests, Deno checks and five photo tests. Separate sh tests/discovery.sh also passed. No hosted verification.

Next OD2-integration, guarded 0037. No hosted changes.

## OD2 · based on a04e30f

Tested the isolated discovery submission foundation before migration integration. tests/discovery.sh and tests/discovery cover append-only origins, default-off MFA policy, owner-bound proof, both catalog reuse directions, live membership and a serialized UTC per-member quota. Reviewed four authenticated additions in docs/proposals/README.md. Disposable PostgreSQL passed after adding the catalog fixture, including eight simultaneous retries and two contenders for one slot. No award or publication capability. No migration registered. Optional scientific fields, upload scanning, publication, effective withdrawal and assessment events are still pending. See docs/TESTING.md.

Next inspect the supplied Claude package with explicit Founder authorization for integration. Keep 0037 reserved. No hosted changes.

## OD1 · based on fadd9bc

Added the member Spiral discovery status contract in Spiral, i18n and docs/API.md with one photo per key and no placeholder amounts. Build and three focused mocked browser tests passed after fixing the route order in the new fixture. Pending Hebrew and English, rejected, undetermined, an approved zero reward, guest anonymity and gestures covered. The schema 0035 server does not emit discoveries yet.

Next OD2. Claude owns 0036 and Codex reserves 0037. No hosted changes.

## C1-review · based on 8f51f05

Added paged review, a private full-size proof dialog and explicit energy, reward and sharing confirmation with note guards. Reports, ProofViewer, i18n, CSS, admin guide and C1a updated. Build and both focused Chromium checks passed including reopening, invalid bytes, Escape and reason requirements. Storage download uses the session and no-store. Header checks do not replace server image validation. Review paging still needs scale testing.

Next record the Founder discovery extension. Claude owns 0036. No hosted changes.

## B1-preferences · based on a60a96e

Guests and members can persist language and theme locally and return to the current Founder defaults. App, i18n, style, configuration guide, smoke B1a and browser fixtures updated. Per-community browser choices are shared on one device profile. On schema 0035 npm ci, 15 Node checks, build, PWA, local SQL including populated upgrade, order, race, independent and unchanged privilege tests passed. Browser suite first hit a stale English selector after switching to Hebrew. Fixed the test and reran all 24 mocked Chromium checks successfully. Three Deno entrypoints checked and five photo tests passed. Supersedes WIP a73a94d on wip/b1-preferences-a60a96e. Never merge that snapshot.

Next C1-review. Claude owns 0036. No hosted changes.

## E1-policy · based on b71eca0

Fixed voting policy publication by allowing only the seven RPC parameters and validating whole days and asymmetric percent limits. Governance, i18n, smoke E1a, tests/voting.sql and mocked Chromium fixtures updated. Build, two governance browser flows and tests/run.sh passed including stale policy, exact stored thresholds and a frozen prior rule. Requires isolated PostgREST verification.

Next B1-preferences. Claude owns 0036. No hosted changes.

## D1-gallery · based on 9f8f699

Added paged personal reports with status, consent, local date and exact category filtering against the original action version. Reports.tsx, i18n, smoke D1b and browser fixtures updated. Build and both focused mocked Chromium flows passed including the Founder queue. Consent is distinct from photo approval. Hosted embedded filtering and Storage access remain unverified.

Next E1-policy, no migration. Claude owns 0036. No hosted changes.

## B2-reuse · based on faae592

Founder Studio can reuse the current action as an independently limited, initially disabled draft with a fresh ID and blank names. Designer, i18n, configuration guide, smoke B13 and browser coverage updated. npm ci, 15 Node tests, build and three focused Chromium checks passed on schema 0035 client code. The prior provider and correction browser failures did not recur here. Claude must still verify 0036 separately.

Next D1-gallery, no migration. Claude owns 0036. No hosted changes.

## A2-visibility · based on 09e1519

Isolated recovery codes in the account view with rotation confirmation, manual hiding, two-minute expiry and stale response protection. Home, RecoveryCodes and i18n passed build and three focused browser flows including delayed completion and pagehide.

Next A2-recovery-audit, migration 0036. No hosted changes.

## D1-gestures · based on 99a0ad0

Added anchored two-finger zoom and pointer dragging to PhotoLayout and Spiral with independent grid and keyboard controls. Build and gallery checks passed. Mocked Chromium pinch initially exposed batched updates losing zoom changes. Fixed with a live scale ref and verified pinch, drag and tap. Physical testing remains open.

Next A2 code visibility and notifications. No hosted changes.

## E1-publication · based on 9d6e49a

Separated publication from voting in Governance and 0035 and added vote closure audits. SQL, order and privilege checks, independent races, build and mocked publish-to-open test passed. Existing Founder clients retain the combined path. A scheduler is still open.

Next D1 gestures, then member account safeguards. No hosted changes.

## C2-correction-ui · based on 4d9dc64

Added Founder reward history, exact decimal confirmation, paged receipts and bilingual wallet labels. Founder, Corrections.tsx, Wallet and i18n passed the build and focused browser tests for transfers and the one-time deduction. Gross totals remain labelled separately.

Next E1-publication and closure audit, migration 0035. No hosted changes.

## C2-correction · based on e017043

Added one audited downward adjustment per report reward in 0034. Original credits and measurements stay intact. Net earned applies to wallets and future earned votes only. SQL, upgrade order, restore, 93-entry privilege comparison and independent races passed. tests/corrections.sql and reward_race.sh cover role denial, insufficient funds and eight parallel retries producing one debit. No arbitrary credits or edits.

Next C2-correction-ui in Founder Studio. No hosted changes.

## C1-duplicates · based on ebcfc51

Added same-version repeated measurement counts to Founder review with 0033 and Reports.tsx. Reviewed the single authenticated report_matches grant and updated the 91-entry snapshot. SQL, guarded upgrades, independent races and privileges passed. The focused mocked browser test caught a missing count prop. Build and rerun passed after fixing the display. No automatic rejection.

Next C2 reward corrections, migration 0034. No hosted changes.

## B2-limit-controls · based on 40a12fd

Enabled bilingual daily and weekly limits with denial and inactive membership guidance. RewardLimits, Designer, Reports and i18n passed the production build and focused mocked approval refusal test.

Next C1-duplicates, migration 0033. No hosted changes.

## B2-limits · based on 6a62eac

Enforced optional daily and weekly per-member action caps in 0032. SQL, upgrade order and privileges passed. The independent runner passed after correcting a fixture cast in tests/reward_limits.sql. tests/reward_race.sh verifies atomic denial across two concurrent approvals. Calendar windows use UTC and weeks start on Monday. Caps follow the submitted version and count approved rewards across versions.

Next B2-limit-controls in the designer and review. No hosted changes.

## B2-source-editor · based on 420f23a

Added a bilingual coefficient editor, formula selection and citations in estimates and report review. Sources.tsx, Designer, Reports, i18n and the configuration guide cover 0031. Build and three focused mocked browser flows passed including proof submission and review.

Next B2-limits, migration 0032. No hosted changes.

## B2-sources · based on 223ebc5

Implemented server-side named coefficients and source citations in 0031. tests/sources.sql verifies private constant binding, malformed sources, spoofed input refusal and pinned approval across updates. Local SQL, both upgrade paths, order checks, unchanged privilege snapshot and independent races passed. Wait for the matching UI before publication.

Next B2-source-editor. No additional migration needed. No hosted changes.

## G2-package · based on 8c8bbfd

Fixed a name collision between the archive reader and SQL builder in ops/package.py. Verified the package in a disposable local clone, including 175 checksums, 24 upgrade entries and byte-identical regeneration of both SQL bundles. Use the latest verified tip instead of d3d25de for packaging. The 0030 suite results are below. Before any approved integration remember main still has automatic deployment.

Next B2-extension references and named coefficients, migration 0031. No hosted changes.

## B2-custom-units · based on edbbe9b

Added bilingual alternative entry units and conversion factors to numeric fields in 0030, Designer, Reports and i18n. One alternative per field, validated by SQL. Submitted numbers remain in formula units. tests/questions.sql and browser/auth.spec.ts verify input conversion, validation and review across versions. Full sh tests/verify.sh passed locally with 15 Node tests, build and PWA, both populated upgrade paths, encrypted restore, ten migration order and installation checks, 79 independent checks, unchanged 90-entry privileges, 18 mocked Chromium tests, three Deno entry checks and five photo tests. Package with python3 ops/package.py and an existing destination directory. Verify both generated SQL files and all 24 upgrade steps. See docs/OWNER_UPGRADE.md and 32 isolated smoke cases. Production remains on hold.

Next B2-extension source references and named coefficients, migration 0031. No hosted changes.

## B2-review · based on 6a3a59e

Added bilingual Studio help and shared readable formulas with pinned rate, cap and rounding in Reports. Designer and Reports share src/energy/expression.ts. Full local tests/verify.sh passed including 15 Node tests, build and PWA, both populated upgrades, order checks, unchanged privileges, independent races, 18 mocked browser flows, three Deno checks and five photo tests.

Next B2 custom entry units. No hosted changes.

## B2-proof · based on e79f6f1

Added versioned photo confirmations to submission and review in 0029, Designer, Guide, Reports and i18n. Supersedes wip/b2-proof-e79f6f1. tests/run.sh, migration_order.sh, privileges.sh, production build and focused mocked browser upload passed. Tests include missing and malformed responses, clarification and approval after edits. These checks require human review of image contents.

B2-review followed this checkpoint. No hosted changes.

## G2-audit · based on 017506d

Reconciled all 85 numbered rows against the current roadmap and retained the final independent documents in docs/proposals/audit. Checked ordered section coverage 1–85, corrected the historical revocation claim and documented §11 boundaries in docs/ADMIN_GUIDE.md. See TASKS.md for open requirements.

Next B2 evidence controls and review usability. No hosted changes.

## R2 · based on d7bd286

Added a Windows owner guide, settings inventory, status query and separate fresh install bundle. docs/OWNER_UPGRADE.md covers R2, R4 and R6–R8. tests/migration_order.sh passed ten checks including fresh installation, refusal on an existing project and both status recommendations. R5 remains A4-live.

Next reconcile the 85-section audit and founder controls. No hosted changes.

## R3 · based on ad49c5f

Restricted deploy.yml to manual dispatch on main with matching full commit input and repository approval variable. YAML structure and 15 Node tests passed including tests/deployment.test.mjs. The old workflow on main still auto-deploys. See the release guide before integration.

Next R2 owner guide. Verify hosted environment protections separately. No hosted changes.

## R1 · based on c9e9a52

Replaced separate 0006 upgrade steps with a single guarded transaction in the release ZIP. Reproduced both Claude failures on cbb4a22. ops/upgrade.py and ops/package.py preserve all original files. tests/migration_order.sh passed all eight checks including skipped 0007 and 0012, duplicate, swap, missing tail and replay with unchanged fingerprints. tests/run.sh passed both populated sources and restore. Raw historical files still bypass the guard if run separately.

Next R3 deployment gate, then R2 owner guide and audit reconciliation. No hosted changes.

## B2-units · based on 0fb80f2 · 0028 rehearsal candidate

Designer.tsx, i18n.ts and tests/browser/auth.spec.ts cover alternate entry units and conversion to formula values. See docs/CONFIGURATION_GUIDE.md and smoke B7. No schema change. Local sh tests/verify.sh passed with clean dependency installation, 14 Node tests, production build and PWA, 367 core SQL/shell PASS lines plus 79 independent checks, unchanged 90-entry grant snapshot, both populated upgrades, encrypted local restore, 18 mocked Chromium flows, three Deno checks and five photo tests. No hosted checks for this revision.

Package the clean branch tip with python3 ops/package.py and an existing output directory. Verify the SHA256SUMS, REVISION and 22 upgrade files covering 0007–0028. Use docs/RELEASE_CANDIDATE.md and all 30 hosted smoke cases in isolation only after authorization. Keep production on hold.

## B2-rounding · based on 225721a

0028, Designer.tsx and i18n.ts offer downward or nearest rounding. tests/questions.sql and browser/auth.spec.ts exercise the setting, overrides and exact issuance after a version change. Local tests/verify.sh passed with 14 Node tests, build and PWA, 367 core SQL/shell PASS lines plus 79 independent checks, unchanged privileges, both upgrade paths, 17 mocked Chromium flows, three Deno checks and five photo tests. Hosted testing remains pending.

## B2-defaults · based on 4e2ac84

0027, Designer.tsx and i18n.ts add optional numeric defaults. tests/questions.sql and browser/auth.spec.ts check invalid defaults, mandatory input and override through proof submission. Local tests/verify.sh passed with 14 Node tests, build and PWA, 358 core SQL/shell PASS lines plus 79 independent checks, unchanged grants, both upgrade paths, 17 mocked browser flows, three Deno checks and five photo tests.

## A3-review2 · based on db4b7f4

0026 and tests/independent_review* enforce finite balances and amounts, default policies and race invariants. See docs/proposals/README.md for findings, deferred policy work and the one intentional permission difference. Local tests/verify.sh passed including 14 Node tests, build and PWA, 348 core SQL/shell PASS lines and 79 independent checks including six concurrency and reconciliation checks, unchanged privileges, 17 mocked browser flows, three Deno checks and five photo tests. Both populated upgrade paths passed. No hosted verification.

## G2-history · based on 4524b6a

Local tests/verify.sh passed with 14 Node tests, production build and PWA, 348 SQL/shell PASS lines including repetitions, privilege checks, 17 mocked Chromium flows, three Deno entry checks and five photo tests. ops/preflight_0006.sql and tests/run.sh exercised both histories, preserved the existing timestamp and rejected repeats. Forms, Studio, style and i18n improve checkbox alignment and explain unavailable settings. tests/config.sql and browser tests cover provider withdrawal and defaults. Retest in isolation before release.

## G2-candidate · based on a8f8e65

Read [the release procedure](docs/RELEASE_CANDIDATE.md) and [hosted smoke plan](SMOKE_TESTS.md). Production release is on hold. No main changes, site deployment, live queries or Supabase changes were made. The archive includes the exact commit, checksums and ordered 0007–0025 list. Never apply 0001–0006 or bootstrap to an existing installation. Use ops/preflight_0006.sql only for the original 0006 state. Keep the old destructive handler retired.

Local verification on Node 24.22, PostgreSQL 17.12 and Deno 2.9 passed via sh tests/verify.sh. Clean npm ci, build, 14 Node tests, PWA check, 328 SQL/shell PASS lines including repetitions, structural privilege rules and the separate 90-entry grant snapshot passed. The populated upgrade preserved the 11 original fixture tables, matched reconciliation output and rejected repeat preflight. The encrypted archive restored with matching table fingerprints. Storage bytes and managed Auth restore were outside this rehearsal.

Mocked checks include 15 Chromium flows. Three Deno entry points type-checked and five synthetic photo tests passed, including access loss during processing. These did not contact hosted Supabase or prove deployed service behavior. The original 85 sections, decisions and migrations 0001–0022 match ea4f1b5. See the separate live evidence section below.

## B2-catalog · based on 7098609

0025, Guide.tsx, Designer.tsx and Reports.tsx implement editable catalog order, built-in icons, bilingual categories and report and proof guidance. The browser checks member filtering, display order and the reviewer’s guidance. The database rejects invalid guidance and pins old instructions. Proof remains mandatory. Structured evidence rules and upload abuse controls are still open.

Clean npm ci and build, 14 Node tests, 326 SQL/shell PASS lines including repetitions, unchanged privilege snapshot, all 15 mocked browser flows, PWA cache, three Deno entry checks and two Deno image tests passed.

## B2-questions · based on a80f176

0024 and src/energy add text, checkbox and dropdown questions. Reports pin the choice labels and private answers. Numeric-only calculations and member gallery projection exclude answers. Review selects the contributor relationship explicitly. Gallery projection must remain in place even after a UI rollback. Published designer samples must be fictional.

Clean install, build, 14 Node tests, 322 SQL/shell PASS lines including repetitions, unchanged 90-entry privilege snapshot, PWA, three Deno checks and two Deno image tests passed. The 15 mocked Chromium flows include synthetic image conversion, upload and review. Test the contributor join with hosted PostgREST separately.

## Previously completed live Supabase tests · reported separately

**Founder-reported manual functional tests, December 16–17, 2026.** The founder tested synthetic accounts with ChatGPT guidance on isolated Supabase JAwL-Test and GitHub Pages. Started at 0001–0005 and finished with the live welcome fix recorded as 0006 in schema_migrations. Final deployed source was f41ac94.

- Passed username/password registration without email and login, founder initialization with one active founder, TOTP dashboard access and founder recovery code generation. Founder approval of pending members, welcome to active membership, distinct founder/member interfaces and dashboard configuration of username-only registration passed.
- Member code generation and password recovery without email worked. Login succeeded with the new password and failed with the old one. Reuse of the consumed code failed.
- Created a single-use invitation and switched to invitation plus approval. Missing and reused invitations were rejected. A valid invitation worked through approval and login. Restored founder approval mode. Turnstile worked during the exercised flows.
- Founder welcome initially failed with P0001 because guard_founder blocked welcomed_at. The live fix passed retesting and became 0006. Hebrew checkbox alignment was confusing, email initially enabled and unavailable Google linking displayed. See G2-history for subsequent local checks.
- This was functional testing only. No comprehensive security audit, direct API or RLS coverage, registration/invitation/recovery races, issued-token revocation, founder-assisted recovery, secondary TOTP, email or Google authentication, invitation expiry/revocation, individual coverage of all five modes, backup/restore or post-0006 features were verified live.

## A3-review · based on 565c2ae

0023 and the privilege suite were reconciled against Claude’s c1bc79d review after checking all changes through ea4f1b5. The original 89 entries were identical. The six broad sequence grants exposed by extending the probe were removed in the migration. One reviewed authenticated RPC adds aggregate registration ages under founder MFA. Nine active membership fixtures and twelve populated tables passed direct access checks. No deletion or assisted reset was implemented.

Local results include clean npm ci, build, 14 Node tests, 302 SQL/shell PASS lines including repetitions, structural and snapshot checks under simulated broad grants, production PWA, three Deno entry checks and two Deno image tests. All 14 Chromium flows used mocked APIs.

## B2-templates · based on 96b876b

src/energy/templates.json provides seven editable examples. Designer.tsx creates a new action for each use, clears stale previews and displays the formula in both designer and member calculator. Tests load the actual examples into temporary PostgreSQL, compare expected joules against founder previews and member estimates and verify that a new coefficient and reward rate leave the first version intact. See tests/templates.sql, tests/browser/auth.spec.ts and docs/ADMIN_GUIDE.md.

Clean npm ci and build, 14 Node tests, 288 SQL/shell PASS lines including repetitions, 14 mocked Chromium flows, production PWA check, 3 Deno entry checks and 2 Deno JPEG tests passed. All 85 specification sections, founder decisions and migrations 0001–0019 are unchanged from the start of this work. No changes to live services, main or existing data. Test installations need migrations through 0022. No migration for templates.

Template examples require local review of assumptions and limits. Units are displayed without automatic dimensional analysis. See TASKS.md for remaining B1, B2 and later work. Hosted verification still requires an isolated test project.

## B1-appearance · based on 97f2c18

Migration 0022 and src/configuration/appearance.ts share preset choices between Studio, change review and the application. Browser checks cover publication, reset in preview, Hebrew and English at 360px and text contrast for body, heading and active tab across 18 color combinations. This is partial accessibility evidence. Test devices, screen readers and other surfaces separately.

Clean npm ci, build, 14 Node tests, 270 SQL/shell PASS lines including repetitions, 13 mocked Chromium flows, PWA cache check, 3 Deno entry checks and 2 Deno JPEG tests passed. Two older browser selectors were made exact after adding the Match palette option. No hosted changes.

## B1-content · based on bad716e

Migration 0021 and the Studio, Brand and Review components add bilingual information sections, instructions, FAQ entries, dividers and internal destinations. The footer displays the information sections in expandable panels. Older client builds cannot display a divider safely. Install the matching client in isolation before publishing new types. No prior configuration was rewritten.

Clean npm ci, build, 14 Node tests, 261 SQL/shell PASS lines including repetitions, 12 mocked Chromium flows, production PWA check, 3 Deno entry checks and 2 Deno image tests passed. See tests/pages.sql and tests/browser/auth.spec.ts. All 85 sections, founder decisions and migrations 0001–0006 are unchanged. Hosted verification and remaining §18 block types are open.

## B1-review · based on 69b84d7

Studio.tsx and Review.tsx compare published and proposed fields, validate earlier versions, preserve the original edit version on background refresh and use rollback_config for unedited retired versions. The server records the source, previous and new publication versions. Browser tests confirmed the default palette after restore, the normal publication path after edits and downloading a valid export after a conflict.

Build, 14 Node tests, 246 local SQL/shell PASS lines including repetitions, 11 mocked Chromium flows and production PWA check passed. Hosted provider behavior remains unverified. No new migration.

## B1-navigation · based on c1bc79d

Recovered and completed the pending 0020 work. Navigation.tsx and PhotoLayout.tsx share the preview and rendered controls with Home and Spiral. The original settings remain valid. Publishing and rolling back navigation preserved synthetic accounts, proof metadata, balances, ledger, votes and audit history.

Clean npm ci, production build, 14 Node tests, 243 SQL/shell PASS lines including repetitions, 9 mocked Chromium tests, production PWA cache check, 3 Deno entry checks and 2 Deno JPEG tests passed. The full specification, decisions and migrations 0001–0006 are unchanged. Hosted installation, touch gestures, physical devices and real provider verification remain open.

## G2 · based on 567ebe5

Clean npm ci, build, 14 Node tests, 223 SQL/shell PASS lines (including repeated fixtures), 8 mocked Playwright flows, production PWA cache check, 3 Deno entry checks and 2 Deno JPEG tests passed. All 85 specification sections, founder decisions and migrations 0001–0006 unchanged. Physical installation, real hosted permissions and end-to-end service tests are still outstanding.

## G1 · based on caaec45

223 SQL/shell PASS lines in the expanded suite. Ten simultaneous reviews returned successfully with a single ledger entry. Existing user identities, original action, ballot, weights, ledger, balances, audit and proof metadata survived configuration changes and an additive column. See docs/TESTING.md for the local scope and outstanding scenarios. Previous 14 Node, 8 Chromium, 2 Deno image tests and build passed.

## F2 · based on 9ac9707

14 Node, build, 215 SQL/shell checks and 8 mocked Chromium tests passed. The adapter is a fixture, not a service. No live connections, treasury, monetary entitlements or exchange.

## F1 · based on c376109

0019 and src/founder/Dashboard.tsx. Build, 11 Node, 210 SQL/shell checks and 8 mocked Chromium tests passed. Verify generated downloads and actual provider status separately.

## E1 · based on e1d0b50

Migration 0018 and src/governance. Build, 11 Node tests, 206 SQL/shell checks and 8 mocked Chromium tests passed. SQL verifies zero-balance proposals, frozen transfer weights, changeable ballots, closure and implementation controls. Current defaults are linear, 7 days, 20% quorum and over 50% support. Policy is pinned on initial proposal save.

## D2 · based on 4217844

0017 and src/member/Safety.tsx. Build, 11 Node tests, 194 SQL/shell PASS lines and 7 mocked Chromium tests passed. SQL covers isolation, read markers, MFA moderation and removal from the feed. Account requests only record decisions.

## D1 · based on 8efe14f

0016, src/spiral and supabase/functions/photo. Build, 11 Node, 188 SQL/shell, 7 mocked Chromium tests, three Deno entry checks and 2 Deno image tests passed. Guest SQL checks assert key-only payloads, member attribution and withdrawal. Hosted Storage, gateway quotas and image processing latency unverified.

## C2 · based on a858890

Migration 0015, src/wallet and tests/wallet.sql. 11 Node tests, build, 180 SQL/shell PASS lines and 6 mocked Chromium tests passed. Browser fixture retries the same transfer after a missing receipt. Verify actual PostgREST joins and receipt recovery before launch.

## C1 · based on 736f337

0014, src/energy/Reports.tsx and tests/reports.sql cover private submissions through founder review, retained consent and single issuance. 11 Node tests, build, 168 SQL/shell checks and 5 mocked Chromium tests passed. Storage objects are SQL fixtures. Real photo delivery, joined PostgREST queries and review UI have not been tested end to end. Browser JPEG normalization alone cannot protect against arbitrary direct uploads. Keep publication disabled until server-side validation.

## B2 · based on 1f05d95

11 Node tests, build, 153 SQL/shell checks and 5 mocked Chromium tests passed. Tests exercise founder preview and member parity, invalid expressions, publication, draft privacy, MFA and limits. Test inputs are public to active members on published definitions. Current designer supports 12 numeric inputs, six operators and a per-action cap. See docs/ADMIN_GUIDE.md.

## B1 · based on 47f8822

11 Node tests, build, 135 SQL/shell checks and 4 mocked Chromium tests passed. Studio draft isolation, stale writes and member denial were checked in SQL. Mocked UI exercised save, reload, preview and publication. See docs/ADMIN_GUIDE.md. Additional B1 scope tracked separately with D1.

## A6 · based on 436dae1

11 Node, 3 mocked Chromium and 126 SQL/shell checks plus build passed. See docs/ARCHITECTURE.md. Actual service rehearsal tasks remain open and do not block local Studio work.

## A5 · based on 4432461

0010 guards the synthetic namespace on Auth and profiles. 11 Node tests, build, 120 SQL/shell PASS lines and 3 mocked Chromium tests passed. Browser fixtures cover expired links, RTL/LTR, application consent and one-time welcome. Run npm run test:browser with CHROMIUM_PATH=/usr/bin/chromium here. Verify trigger compatibility and real provider flows in isolation before enabling public signups.

## A4 · based on b66a276

11 Node tests, build and 115 SQL/shell PASS lines including repeated baseline checks. tests/run.sh and tests/upgrade.sql exercised fresh installation and populated upgrade from 0006, 11 table comparisons and GnuPG byte comparison before restore. Hosted backups, Storage and off-site automation remain outstanding.

## A3 · based on 0b44585

11 Node tests, build and 84 SQL/shell checks passed. tests/config.sql covers invalid configuration, privilege separation and withdrawn provider readiness. Unsupported legacy sections remain stored but are withheld by read_config until reviewed. Verify real platform grants and provider readiness on isolated Supabase. Never put credentials in arbitrary content or reasons.

## A2 · based on a35cbfb

0008 adds bounded counters, explicit code revocation and serialized code rotation. Edge request parsing, registration and recovery handlers, App.Reset, Founder MFA and both languages changed. SETUP.md describes proxy requirements. No proxy is assumed. Shared fallback quotas and username limits can still affect legitimate users after CAPTCHA. Tests cover revocation failure and retry, untrusted headers, request size, code revocation and owner reassignment. 11 Node tests, build, Deno check of both entry points and 71 SQL/shell checks passed. Backup TOTP, real session termination and trusted gateway behavior still need isolated service rehearsal.

## A1 · based on 63f8ff0

Migration 0007 verifies 0006 and records versions 6 and 7. Pause writes and retire the old registration handler before switching SQL. Install the matched Edge handlers and then the UI under docs/RELEASE_CANDIDATE.md before reopening. Old registration calls will fail closed after the change. Never run the old destructive handler against the new schema. The updated handler can leave an unfinished account. Sign in with the original credentials to resume. Founder sees counts older than one hour for marked accounts. Project owner can separately inspect orphan_auth_users() for legacy cases. Never remove those accounts. Consent records use published config version (0 for built-in bilingual defaults). Founder review of policy text is still required before public launch.

Verified 7 Node tests (replacement cases for destructive mocks), build and 67 SQL/shell checks including tests/registration.sql. Supabase Auth metadata, PostgREST, actual provider logins and the new screens remain unverified outside local fixtures.

## What exists

- React/Vite with Hebrew RTL and English LTR, Supabase client and Turnstile. src/App.tsx implements authentication, registration completion, recovery, membership status and first welcome. src/founder/Founder.tsx has TOTP, member decisions, invitations, registration settings and recent version restoration. These screens have not been verified end to end.
- Edge handlers register and recover use privileged server APIs. Email and Google are optional and default off. Keep public sign-up disabled pending provider readiness and internal-address safeguards.
- 0001–0002 establish community, branch, identity, membership, config, role, asset, ledger, balance and audit foundations. 0003 adds recovery, invitation and configuration controls. 0004 adds five modes, per-code overrides, community joining and MFA restrictions. 0005 checks live sessions in me() and tracks welcome. 0006 permits founder welcome while protecting membership. It does not insert version 6 in public.schema_migrations. 0007 reconciles that omission.
- Founder settings support drafts and a limited bilingual CMS. Numeric action and formula tools are available. Catalog reporting and private proof workflows exist. Proposal governance is present. Connect has contracts and mocks only. PWA cache behavior is tested locally. See TASKS.md for A1–G2 and future-only boundaries.

## W1 baseline evidence · 2026-12-17

| Local check | Result | Scope |
| --- | --- | --- |
| npm ci, npm test | 8/8 passed | Node 24.22.3, mocked registration and recovery handlers |
| npm run build | Passed | TypeScript src and Vite production bundle, no Deno runtime check |
| sh tests/run.sh | 50 PASS | PostgreSQL 17.12 with tests/stub.sql, all six migrations. Original 48 checks plus founder welcome and suspension protection |
| SQL coverage | Local only | Selected RLS/MFA, invitations, rollback, ledger constraints, concurrent transfers, recovery race and dump/restore aggregate comparisons |

The stub supplies synthetic sessions. Denial helpers accept any SQL exception. These checks do not establish hosted Auth permissions, exact rejection reasons or full recovery. This candidate has no hosted smoke results. Real provider browser flows, provider redirects, Turnstile, Edge runtime, actual session claims, backup of Auth and Storage, and Pages delivery remain unverified. Use isolated synthetic data. No live changes without explicit founder approval.
