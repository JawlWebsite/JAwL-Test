# JAwL development history

## 2027-01-01 · Help

- A question mark in the header opens a short explanation of the tabs, in Hebrew and English. Guests also see where to register. The Studio page "Help" replaces the built-in text.

## 2026-12-31 · Where a transferred jAwL came from (0068)

- A transfer in the wallet names the action its jAwLs were earned by. What arrived first leaves first, and the source stays when it is passed on.
- The sender and the recipient see the name of the action only. Balances and transfers work as before.
- The transfer form now says "a reason and/or a photo", as the Founder asked.
- "מאגר הזבל" is now called "מאגר הג'אול" (jAwL repository) everywhere, also in the Founder's settings. Only the name changed.

## 2026-12-31 · Registration says what is missing

- Pressing Submit marks each field that is missing or wrong and says what it needs. Nothing is sent until all are right.
- A space after the username is ignored, and a taken username is named as a possible reason.

## 2026-12-31 · Notices and log out from the logo

- The logo shows the number of unread notices. Pressing it opens the notices, with Log out below. The bell is gone and the list left the Account tab, where Log out also remains.
- The button that reset language and theme is gone. The language button and "Community theme" do the same.

## 2026-12-30 · Short form for a new action

- "Add an action" in the Founder panel asks for a name, a photo instruction, a category (with "Other") and how often it is rewarded. The full editor stays as "Advanced action editor".
- The catalog holds "Promoting the jAwL idea", recorded without an energy saving. It is not published by itself.

## 2026-12-30 · Transfers with a reason, a photo and a condition (0067, installed on JAwL)

- A wallet transfer carries a reason, a photo or both. At least one is required.
- The sender may offer the photo to the Spiral. After the Founder approves, members see it with the reason and without names.
- A transfer above the balance is recorded as conditional and is made once the balance allows it. Another member can pay it from the Spiral.
- The transaction list names the other side of each transfer.

## 2026-12-30 · Member menu on one line

- On a computer the member menu stays on one line in both languages, and the status no longer covers the bell.
- In English the reuse store is called "Waste repository".

## 2026-12-30 · Report first, and מאגר הזבל

- Report is the first tab and the Spiral the second. An order saved in Studio is kept.
- The Community tab says "מאגר הזבל" again instead of "שימוש חוזר".

## 2026-12-30 · Welcome screen

- The screen after the first sign-in has a new Hebrew heading, no introduction line and one button, "Let's do it". A heading saved in Studio still replaces the default.

## 2026-12-30 · Registration texts

- The default community rules are the Founder's new sentence, in both languages. Rules saved in Studio still replace it.
- The joining reason is still optional and no longer says so.

## 2026-12-30 · A note before asking for clarification

- The three answers to a proposal are named Publish proposal, Ask the member to clarify and Reject proposal, and each asks its own question before it is sent.
- When reviewing a proposal, the buttons that ask for clarification or reject it stay off until the Founder writes a note, and the field says so. Publishing still needs no note.

## 2026-12-29 · One jAwL for each approved report · 0066

- In Currency Policy the Founder chooses a fixed reward for each approved report or a reward by the energy saved, and may limit how many reports a member sends in a day. Off until published.
- The quantity and energy of every report are kept and shown as before. The overview under Account now also shows the kilowatt-hours saved.
- Reports sent before a change keep the rule of the day they were sent.

## 2026-12-29 · Simple member screens · 0065

- Votes, Community, Wallet, Account and Spiral follow the short report form: one main action, few fields, and everything else under one click. Nothing is removed.
- A proposal, discussion, shared knowledge or given object starts from one text. An open vote shows its title, end date, voting power and the two choices, with the figures and discussion below. Closed votes are folded.
- The wallet finds a recipient while the member types. Messages, safety and logout moved to Account, and the bell leads there.
- The Founder can correct the quantity of any report that waits for a decision. The control is drawn as a button, because in the live test it was not recognised as something to press.
- A report card shows the member, date, quantity, sum and photo. The guidance, what the member confirmed, the limits and the formula wait under Action details. Something not confirmed, a written answer and a repeat warning stay in sight.

## 2026-12-29 · One per report, limit hints

- Every report counts as one of the action's unit, or as the report default from Studio. The form shows what is counted and what the member confirms by sending, so automatic approval works from it. Meter readings, several quantities and open questions still wait for the Founder.
- Studio says how many reports like the example the daily and weekly limits allow, and warns before publishing when a limit is missing or too low. The trust permissions list the actions without a limit.

## 2026-12-29 · Votes tab loads when opened

- The Votes tab read its list once, when the site loaded. A proposal sent later was missing until a refresh. The list now loads whenever the tab is opened. Found in the live test on JAwL-Test.

## 2026-12-29 · Short report form · 0063, 0064

- The report form has an action, optional notes, one photo with preview, two sharing choices and the send button. Quantities, questions, guidance, the estimate and the second photo are no longer asked of the member. The calculator, definitions and stored data stay.
- A report without a quantity is "Not yet estimated". The Founder enters the quantity and answers in the review queue, and nothing can be approved or paid before that.
- A photo the Founder adds to a credit is shown to members in the Spiral at once without a name. The name appears after the member agrees.

## 2026-12-29 · Founder credit · 0062

- The Founder can credit an active member for a published action, under Members. The calculation, rate and limits are those of an ordinary report, and the exact sum is confirmed.
- The photo is optional and never published. The Founder confirms that the member was asked what they would have done otherwise.
- The member gets a notice, and the history says that the Founder reported and whether there is a photo.
- An identical report within 24 hours, the Founder as recipient and a person who is not an active member are refused.

## 2026-12-28 · Trust permissions · 0061

- The Founder can let the server decide for one member: approve catalog reports, add their points, publish photos the member shares. The three are separate, off by default, and changed on the member's card with the authenticator. Every change is kept.
- An automatic approval happens while the report is sent. A similar report within 24 hours, a reached daily or weekly limit, an action without such a limit and a report without points wait for the Founder as before.
- What a permission does not cover stays in the Founder's review queue: the points or the photo of a report that was already approved.
- With the photo permission, shared photos of open discoveries are published at once too. Their energy still needs the Founder's decision.
- The report form tells the member when a photo is published at once, and whether the points were added or wait.
- Removing a permission applies to the next report. Suspending a member ends all their permissions.

## 2026-12-29 · Accounts for the event

- A signed-in member can change the password in Account. The current password is checked first, and other devices are signed out.
- `ops/accounts.mjs` opens sign-ins in advance from a list of usernames, with random first passwords. At the first entry the person must choose a new password, then a display name, and accept the rules.

## 2026-12-28 · Launch preparation

- `ops/backup.mjs` saves and restores an encrypted copy of a project with logins and photos. Rehearsed locally only.
- The four Edge Functions accept Supabase's new keys as well as the old ones. Not deployed.
- `tests/acceptance.mjs` runs the member journey on a local Supabase stack, and `demo/event.test.mjs` runs the event walkthrough.

## 2026-12-28 · Pre-launch usability

- The Founder's overview counts everything that waits. Before, each queue stopped at 20 records, and clarification replies were found only among the first 20 discoveries. Older records are reached with "Show more" and with pages in the photo queue. A link opens its record on any page of the list.
- The Founder workspace shows one section at a time: daily management (overview, reviews, members) and advanced settings (content, catalog and policies). Unsaved edits stay when moving between them, and Studio returns to its section after saving. On a phone a button always leads back to the overview.
- A member's history opens the record of a notice on any page.
- The estimate shows the action, the quantity, the result and the photo first. Sources, assumptions, limits and the formula are in one closed part, and so is the choice of entry unit. Saved energy in J and the reward in points each have their own name.
- Amounts in reports are written in groups, 19,440,000. The text of the number is formatted, so no digit is rounded.
- A photo of an unsupported type or size is refused when it is chosen, not after submission.
- Walking and cycling are one template, which asks for the distance of the avoided car trip. Photo instructions for air drying, cold wash and walking or cycling require no GPS or home photo. Air drying asks for a second photo, of the dryer, in the first report.
- A catalog report can hold a second, optional photo. The browser joins the two into one numbered picture, and the form says that sharing shows both.
- The six tabs keep whole words on a 320 px phone.

## 2026-12-28 · First screen for guests

- On a phone the logo and language share the top row, then come Log in and Register, then the Spiral. Pressing one of them opens its form in place without scrolling, and pressing it again closes it. Password recovery appears once a form is open.
- On that screen the Spiral's heading, numbers and buttons are centered, with members, actions and points in one row and the energy total below them.
- The Spiral shows one energy total in J, without the kind of energy. The wallet and the Founder's reports still show totals by kind.
- On a computer the Spiral is on the left and the form on the right, in both languages.

## 2026-12-28 · Notification bell

- Members see a bell in the header with the number of unread notices. It opens the list of notices.
- Notices refresh every minute while the page is in view, and when the member returns to it. The site sends nothing while it is closed.

## 2026-12-28 · Studio choices · 0060

- Founder Studio has three new choices under branding: the name of the points, the main menu on a computer (by default at the top for members and at the side for the Founder), and an uploaded picture as the logo. They are drafted, reviewed, published and restored like every other setting.
- Members start from the report screen instead of the Spiral, unless settings saved in Studio name another default tab. The Founder still starts from the workspace.
- The transfer form is headed "העברת jAwL", with the current points name.
- The points name is only what is shown. Balances, history and the saved currency symbol do not change. Texts in src/i18n.ts take the names from {points} and {app}.
- An uploaded picture is redrawn as a PNG of at most 256 pixels. The phone app icon stays the coin. Exported settings name the picture but do not contain it, so they work only in the same community.

## 2026-12-27 · Menus swapped

- On wide screens the app's menu is at the side and stays in view while the page scrolls. The Founder's sections menu is above the workspace and stays in view too.
- On tablets the app's menu stays at the top. The phone menu is unchanged. A screen chosen from the menu opens at its top.

## 2026-12-27 · Name written jAwL

- The site writes the name as jAwL everywhere, as the Founder asked. The spelling is defined once in src/core/name.ts. The currency symbol saved in the database stays "JAwL", because rewards and balances are found by it. Texts the Founder wrote are not changed.
- The default community rules shown at registration are now only "כבדו את הקהילה" ("Respect the community"). Text saved in Studio replaces them.

## 2026-12-27 · Wallet heading

- The transfer form in the wallet is headed "העברת הג׳אול" ("Transfer JAwL" in English), as the Founder asked, without a dot and symbol after it.

## 2026-12-27 · Password confirmation in recovery

- Both recovery screens ask for the new password twice. A mismatch is reported before the recovery code or the Founder's approval is spent.

## 2026-12-27 · Password recovery help · 0059

- Members without an unused recovery code see a reminder after each page load until they create codes. It can be postponed.
- A member without codes can ask the Founder for help: the member's browser keeps the key, the Founder identifies the member by a request code and approves, and the member chooses a new password.
- When Auth's reply to a password change is lost, recovery now says that the result is uncertain instead of saying that the password was not changed.

## 2026-12-27 · Logo

- The Founder's gold coin replaces the interim wordmark in the header, the browser tab and the app icons. The leaf and the sun stay available in Studio.
- All logo files are drawn by `ops/logo.mjs`.

## 2026-12-27 · Author note · 0058

- The Founder can leave a note for the author of a forum topic or library item, together with the approval or later. Only the two of them see it, and the author gets a notice.

## 2026-12-27 · Reuse · 0057

- The Community tab has a third part, the reuse store ("מאגר הזבל"): objects with a photo, receipt, borrowing or keeping, a line, returns, late marks and history.
- Only the Founder sees who holds an object. Photos are shown to active members only.
- The Founder can turn on automatic approval and change limits without code.

## 2026-12-27 · RC-N, RC-O

- "Show password" in sign-in, registration, recovery and password reset.
- The member's name is centered in the header. An interim JAwL wordmark in connected letters replaces the spiral beside the name.

## 2026-12-27 · Knowledge · 0056

- The Community tab has a second part, the knowledge library: articles, guides, links and workshops, with search and categories.
- Workshops have seats, registration, a waiting list, an optional JAwL balance that is not charged, and meeting details shown only to participants.
- An item can open a linked forum discussion.
- The settings of each part are described once, as data. The Founder's form, the members' list and the server check read that description.
- Member cards for the Founder label the display name and the username.

## 2026-12-27 · Forum · 0055

- A Community tab with a forum: topics by category, replies, editing, removal and content reports.
- The Founder changes the forum rules without code, restores earlier versions, approves, hides and closes posts.
- A discussion can become a linked proposal, and a published proposal can open a discussion. A rule change can cite the decision it carries out.
- Notices about replies and decisions open the discussion.

## 2026-12-27 · Catalog-templates

- The Action designer offers the six approved first actions with names, numbers, conditions, photo instructions, sources and a 20,000 cap. The Founder reviews and publishes each one. Members see nothing before that.
- Every report on them requires confirming the condition, for example that the trip replaced a petrol or diesel car.

## 2026-12-27 · RC-I, RC-K, RC-L, RC-M · 0053, 0054

- Username registration works with real Auth. The reserved-name guard now checks the finished account at commit (0053).
- After the password, the Founder sees only the authenticator code until it is accepted. The server also refuses the Founder's transfers without it (0054).
- The header shows the member's display name, and Account shows the display name and username.
- "Dashboard and reports" opens once. The Founder menu and its section share one name, "Content and settings".
- Discovery, upload, participation, discovery reward and voting settings cannot be published again with unchanged values.

## 2026-12-26 · Walkthrough-sharing

- New reports and environmental discoveries start shared with members. The member can switch this off, and a line above the send button shows the choice.
- An opt-out stays when the estimate is recalculated or the action changes. Guest sharing always starts off.
- Saved reports and discoveries are unchanged.

## 2026-12-26 · Walkthrough-operations

- Account opens on an overview: balance, unread notices, open requests, waiting reports and the latest six photos with their statuses.
- Notices name their event and open the exact record. When the record is not certain, they open its section.
- Wallet opens on the balance and Votes on a new proposal, with a button to the active votes.
- Submission, photo publication and energy decisions show their own dates. Report filters start collapsed. Mixed numbers and units read correctly in Hebrew.

## 2026-12-26 · VR-1

- Visual redesign on design/visual-redesign: one design system, a true spiral arm for photos, three button levels, clearer sections, a Founder side menu, a wide guest layout and a self-hosted Rubik typeface. Fixed oversized icons in the Studio preview. No text, data or server change. Approved by the Founder and merged.
- At the Founder's request, gave Report, Wallet, Votes, Account photos, the Founder queue and Welcome the look of the Spiral screen: figures at the side where they fit and content on the same softly lit panel.
- At the Founder's request, the dark green look of the Spiral screen is now the default where neither the visitor nor the published settings choose a mode. Light and Device settings stay available. A mode the Founder already published is kept. Two assertions about the default mode in tests/browser/auth.spec.ts were updated.

## 2026-12-23 · RC-D and RC-A

- Added read-only before and after comparison for the 0006 upgrade and a test with 27 deliberate changes.
- Added docs/MAINTENANCE.md: write boundary, export with tested restore, and reopening order.
- Added ops/restore_prepare.sql. A standard CLI restore otherwise opened internal functions to anonymous visitors.
- Recorded the backup exception for JAwL-Test and the Founder's statement on JAwLive.

## 2026-12-23 · RC-C

- Limited photo processing per member, trusted address or shared guest bucket, charged after visibility and before the private download.
- Documented gateway settings, authorization and limits for all four Edge Functions, and the trusted proxy requirement before real members.

## 2026-12-23 · RC-B · 0052

- Pinned search_path to pg_catalog, public, pg_temp on 27 functions. Settings only, no body, grant or data changes.
- Added a behavior test, a rule for every application function and a postflight check.

## 2026-12-23 · Ownership and release amendments

- Recorded Claude Code as sole owner of dev/reconciliation and added RC-A to RC-F for the Founder's upgrade amendments.
- Reviewed assisted recovery v2 and deferred it from this release. Draft and findings are on wip/claude-recovery-v2-71cb376.
- Corrected stale version and function references in the smoke plan, backup guide and data model.

## 2026-12-21 · Walkthrough-recipient · 0051

- Added active-community recipient lookup by username or partial display name with a five-result cap, literal matching and private 20-per-minute and 100-per-UTC-day search counters. Existing transfer and ledger logic is unchanged.
- Required explicit recipient selection in the bilingual wallet, mirrored the behavior in the persistent synthetic demo and kept the selected account in the final transfer confirmation.
- Passed local build, 26 Node tests, 10 demo lifecycle tests, 38 Chromium tests, full synthetic PostgreSQL upgrade and restore, migration order, independent review and an unchanged privilege snapshot. Hosted C3a remains pending.

## 2026-12-21 · Visual-redesign-2

- Refined the shared app shell and original SVG tab icons, preserving Founder-customized navigation and theme controls. Added a compact mobile bottom bar and responsive desktop spacing.
- Made Founder operation queues active-first and responsive. Clarified member report estimate, photo evidence and form hierarchy without altering approval or reward behavior.
- Fixed a real CSS regression where nested Studio preview tabs covered an actionable mobile control. Verified 26 Node tests, 10 demo lifecycle tests, 38 Chromium tests, 10 local browser visual checks, a real catalog estimate, dark mode and the production build. Captured before/after evidence and limitations in `docs/VISUAL_ACCEPTANCE.md`.

## 2026-12-17 · W1 · dev/reconciliation

- Established AGENTS.md and CLAUDE.md, prioritized SPEC §§1–85 in TASKS.md and replaced the ZIP handoff with a branch checkpoint in PROGRESS.md.
- Updated SETUP.md for 0006, branch safety and profile-preserving founder recovery.
- Isolated tests/run.sh from existing databases and added founder onboarding and protection checks in tests/modes.sql. No application or migration changes.

## 2026-12-17 · f41ac94

- Added migration 0006 to allow founder welcome timestamps while retaining the founder membership guard.

## 2026-12-17 · b11bbd1

- Initial Phase A source, specification, decisions, migrations 0001–0005, authentication and founder screens, Edge Functions, tests, setup and Pages workflow. Deployment status has not been independently verified.

## 2026-12-17 · A1

- Added migration 0007, a non-destructive username handler with retry, authenticated registration resume and live-session checks across providers.
- Added password confirmation, joining reason, consent version, founder application details and unfinished count. Updated stub and registration regression suite.

## 2026-12-17 · A2

- Checked final sign-out results, added recovery-code revocation, backup TOTP enrollment, bounded request and rate controls, Turnstile hostname checks and optional authenticated proxy attribution. Added migration 0008.

## 2026-12-17 · A3

- Migration 0009 enforces typed configuration, optimistic concurrency, version-linked audits and provider readiness on publication and rollback. Founder switches reflect setup.

## 2026-12-17 · A4

- Added populated migration, rollback and encrypted local restore checks plus docs/MIGRATIONS.md and backup guidance.

## 2026-12-17 · A5

- Added reserved login protections, PKCE link cleanup, animated welcome, status refresh, decision history and bilingual browser fixtures.

## 2026-12-17 · A6

- Separated auth, member and founder screens with shared types and community ID. Migration 0011 adds registry metadata and policy references.

## 2026-12-17 · B1

- Added migration 0012 and Founder Studio drafts, history, validation, import/export, registration controls, bilingual blocks and branding preview.

## 2026-12-17 · B2

- Added versioned numeric action designer, visual expression trees, server validation and generated member estimates in migration 0013 and src/energy.

## 2026-12-17 · C1

- Added catalog reporting, private proof and consent, clarification, atomic approval, review quotes and ledger issuance. Seeded 11 optional provisional drafts separately.

## 2026-12-17 · C2

- Added exact-recipient transfers, private paged wallet, balance and savings totals, confirmation and receipt retry handling.

## 2026-12-17 · D1

- Added Energy Spiral and grid, public totals, consent-checked feed, anonymous guest photo viewer and JPEG re-encoding Edge Function.

## 2026-12-17 · D2

- Added notifications, photo reports, safety and deletion requests, audited moderation and consent enforcement.

## 2026-12-17 · E1

- Added proposal drafts and review, versioned governance settings, immutable weights, ballots, results and decision tracking.

## 2026-12-17 · F1

- Added MFA-restricted founder dashboard, audit pages and CSV/JSON reports by month, action and accounting boundary.

## 2026-12-17 · F2

- Defined Connect interfaces and synthetic provenance, permission, revocation and second-asset tests. Added future branch and integration guides.

## 2026-12-17 · G1

- Added concurrent approval and populated preservation scenarios, acceptance evidence matrix and security rotation guidance.

## 2026-12-17 · G2

- Added README and remaining guide set, PWA manifest, icons, scoped service worker and production bundle test. Development package only.

## 2026-12-18 · B1-navigation

- Completed migration 0020 and added bilingual tab editing, default screen, protected Account access and configurable gallery views in Founder Studio.
- Added a shared layout preview, browser publication and reactivation checks, validation and populated rollback tests.

## 2026-12-18 · B1-review

- Added field-by-field publication review and audited restoration from an earlier published version. A concurrent save leaves the editor available for export and prevents stale publication.

## 2026-12-18 · B1-content

- Added 0021 for bilingual information sections, login and registration instructions, footer, structured FAQs, dividers, internal links and page buttons. Added guest publication and rollback tests. Older clients need the compatible renderer before using new block types.

## 2026-12-18 · B1-appearance

- Added validated theme, accent, typeface and text size presets in 0022. Shared defaults between preview and publication. Verified text contrast across all supported theme and color combinations.

## 2026-12-18 · B2-templates

- Added seven editable action templates and formula summaries for founders and members. Verified the bundled examples using the database evaluator and tested coefficient and conversion rate changes across versions.

## 2026-12-18 · A3-review

- Integrated Claude’s privilege and direct-access tests. Added 0023 to restrict identity sequences, check membership before a vote lock and expose aggregate incomplete-registration ages to the MFA founder. Documented every snapshot change and held the recovery and cleanup drafts for review.

## 2026-12-18 · B2-questions

- Added bilingual text, checkbox and dropdown fields from design through reporting and review. Migration 0024 keeps answers out of formulas and the Spiral. Pinned the report contributor join and added tests for private answers and proof submission.

## 2026-12-18 · B2-catalog

- Added editable bilingual categories, display order, icons, action descriptions and photo guidance with pinned version review in 0025. Added member filtering and tests for ordering and guidance changes.

## 2026-12-18 · G2-candidate

- Prepared the 0025 source candidate, ordered 0006 upgrade inventory, read-only preflight and postflight, ledger reconciliation, encrypted fixture restoration checks, release order and 28 hosted smoke cases.
- Pinned the Supabase SDK for all three Edge endpoints. Tested photo request validation, CORS and withdrawal during image processing. No hosted deployment.

## 2026-12-18 · G2-history

- Recorded founder-reported 0006 tests separately. Verified both migration histories locally, aligned bilingual checkboxes and clarified unavailable provider settings.

## 2026-12-18 · A3-review2

- Integrated Claude’s independent wallet and governance suite. Migration 0026 enforces finite amounts and initializes missing community voting policies. Existing grants and policy versions are unchanged.

## 2026-12-18 · B2-defaults

- Added optional numeric defaults in 0027 and bilingual Founder Studio controls. Member edits override the initial value. Required inputs remain enforced.

## 2026-12-18 · B2-rounding

- Migration 0028 adds a choice of nearest or downward rounding for future action versions. SQL tests cover exact reward confirmation, caps, reviewer adjustments and approval across a policy change.

## 2026-12-18 · B2-units

- Added alternate duration, distance, energy and power input units to generated previews and reports. Conversions preserve formula units and leave the SQL contract unchanged.

## 2026-12-18 · R1

- Replaced separate 0006 upgrade steps with a single guarded transaction in the release ZIP.

## 2026-12-18 · R3

- Restricted deploy.yml to manual dispatch on main with matching full commit input and repository approval variable.

## 2026-12-18 · R2

- Added a Windows owner guide, settings inventory, status query and separate fresh install bundle.

## 2026-12-18 · G2-audit

- Reconciled all 85 numbered rows against the current roadmap and retained the final independent documents in docs/proposals/audit.

## 2026-12-18 · B2-proof

- Added versioned photo confirmations to submission and review in 0029, Designer, Guide, Reports and i18n.

## 2026-12-18 · B2-review

- Added bilingual Studio help and shared readable formulas with pinned rate, cap and rounding in Reports.

## 2026-12-18 · B2-custom-units

- Added bilingual alternative entry units and conversion factors to numeric fields in 0030, Designer, Reports and i18n.

## 2026-12-18 · G2-package

- Fixed a name collision between the archive reader and SQL builder in ops/package.py.

## 2026-12-18 · B2-sources

- Implemented server-side named coefficients and source citations in 0031.

## 2026-12-18 · B2-source-editor

- Added a bilingual coefficient editor, formula selection and citations in estimates and report review.

## 2026-12-18 · B2-limits

- Enforced optional daily and weekly per-member action caps in 0032.

## 2026-12-18 · B2-limit-controls

- Enabled bilingual daily and weekly limits with denial and inactive membership guidance.

## 2026-12-18 · C1-duplicates

- Added same-version repeated measurement counts to Founder review with 0033 and Reports.tsx.

## 2026-12-18 · C2-correction

- Added one audited downward adjustment per report reward in 0034.

## 2026-12-18 · C2-correction-ui

- Added Founder reward history, exact decimal confirmation, paged receipts and bilingual wallet labels.

## 2026-12-18 · E1-publication

- Separated publication from voting in Governance and 0035 and added vote closure audits.

## 2026-12-18 · D1-gestures

- Added anchored two-finger zoom and pointer dragging to PhotoLayout and Spiral with independent grid and keyboard controls.

## 2026-12-18 · A2-visibility

- Isolated recovery codes in the account view with rotation confirmation, manual hiding, two-minute expiry and stale response protection.

## A2-recovery-audit · interruption

- Reserved 0036 on a separate incomplete WIP branch at d99076f. Development remains at schema 0035. See PROGRESS.md before resuming.

## 2026-12-18 · B2-reuse

- Founder Studio can reuse the current action as an independently limited, initially disabled draft with a fresh ID and blank names.

## 2026-12-18 · D1-gallery

- Added paged personal reports with status, consent, local date and exact category filtering against the original action version.

## 2026-12-18 · E1-policy

- Fixed voting policy publication by allowing only the seven RPC parameters and validating whole days and asymmetric percent limits.

## 2026-12-18 · B1-preferences

- Guests and members can persist language and theme locally and return to the current Founder defaults.

## 2026-12-18 · C1-review

- Added paged review, a private full-size proof dialog and explicit energy, reward and sharing confirmation with note guards.

## 2026-12-18 · OD0

- Recorded the Founder-approved discovery and assessment extension in DECISIONS and SPEC with ordered dependencies, ownership and acceptance gates.

## 2026-12-18 · OD1

- Added the member Spiral discovery status contract in Spiral, i18n and docs/API.md with one photo per key and no placeholder amounts.

## 2026-12-18 · OD2

- Tested the isolated discovery submission foundation before migration integration.

## 2026-12-18 · A2-integrate

- Integrated Claude’s 0036 recovery history, rotation limit, private notices and owner-only login replacement with matching SQL tests and release guards.

## 2026-12-18 · OD2-integration

- Integrated guarded migration 0037 for private discoveries, optional unverified measurements, separate withdrawal history and a shared proof registry.

## 2026-12-18 · OD2-client

- Added bilingual opt-in discovery settings, a photo-plus-description form and private history with withdrawal.

## 2026-12-18 · OD3-publication

- Added independent MFA photo decisions, private reasons, anonymous guest keys and pending member projections in 0038.

## 2026-12-18 · OD3-client

- Added independent photo review with an inspection gate, contributor-visible reasons and separate private decisions.

## 2026-12-18 · OD4-assess

- Added 0039 assessment permissions, scientific proposal validation, separate nonnumeric questions, notification settings and immutable history.

## 2026-12-18 · OD4-client

- Added Founder participation controls, scientific estimate and information-request forms in the member photo viewer and a private contributor history.

## 2026-12-18 · OD5-energy

- Added 0040 for versioned discovery terms and one immutable decision per discovery.

## 2026-12-18 · OD5-client

- Connected Founder reward policy settings, source selection, manual calculation revisions, separate energy outcomes and exact confirmation.

## 2026-12-18 · OD6-promotion

- Added guarded 0041 for private, audited promotion to a reproducible inactive draft.

## 2026-12-18 · OD6-client

- Connected bilingual Designer to private approved calculations with manual mapping, required sources, exact preview and separate publication.

## 2026-12-18 · OD5-correction

- Extended Founder reward history and one-time downward corrections to discovery credits in 0042.
- Handover includes Claude recovery 0036, private discovery 0037, independent publication 0038, community assessments 0039, Founder energy decisions 0040 and Designer promotion 0041. Codex claims released. Hosted validation remains pending.
- Verified 291f98d locally, including 15 Node tests, build and PWA checks, PostgreSQL with migration order, concurrency and privilege checks, 30 mocked Chromium tests, Deno checks and 5 photo tests. No hosted tests.

## 2026-12-19 · A2-client

- Integrated Claude’s bilingual rotation refusal message and browser test without replaying 0036.

## 2026-12-19 · OD3-quota

- Added shared atomic daily proof upload limits in 0043 covering both pathways and unattached uploads.

## 2026-12-19 · OD3-controls

- Connected shared daily upload controls to Founder Studio in Hebrew and English.

## 2026-12-19 · OD3-image

- Added internal proofFingerprint to the photo Edge module with bounded JPEG decoding and SHA-256 over dimensions and decoded pixels.

## 2026-12-19 · OD3-gate

- Required trusted proof receipts for both new submission paths in 0044.

## 2026-12-19 · OD3-verify

- Wired authenticated verify-proof to both upload paths in Reports and updated the four-function upgrade sequence.

## 2026-12-19 · QA-current

- Fixed mirrored thresholds, narrow metrics, control labels and CRLF workflow parsing after reproducing on d0c90f7.

## 2026-12-19 · OD4-dialogue

- Added 0045 for private contributor answers, immutable linked revisions and audited Founder hide or restore.

## 2026-12-19 · OD4-interface

- Added bilingual revision forms, contributor answers, MFA hide and restore controls and read-only history after decisions.

## 2026-12-19 · OD7-restore

- Extended postflight and the encrypted local restore comparison to private proof receipts and Storage revision binding.

## 2026-12-19 · QA-mfa

- Added a bilingual explicit authenticator label, numeric direction and one-time-code hint in Founder.tsx and i18n.

## 2026-12-19 · B2-condition

- Added 0046 for strict, inclusive and equality comparisons with two validated result expressions.

## 2026-12-19 · B2-conditional-ui

- Connected bilingual visual comparisons and two result branches to Designer, protected coefficient references and rendered shared formula summaries.

## 2026-12-19 · A2-review19

- Reviewed Claude’s recovery draft and added permanent interruption procedures in AGENTS.md.

## 2026-12-19 · B2-dimensions

- Added automatic unit checks to Founder previews and new versions in 0047 with bilingual Designer feedback.

## 2026-12-19 · B2-policy

- Added independent catalog reward versions in 0048 with MFA, exact preview confirmation, rounding and per-action, daily and weekly caps.

## 2026-12-19 · Global-rate

- Implemented bilingual Currency Policy in 0049 with Founder MFA, preview, confirmation and immutable conversion versions pinned on both submission paths.

## 2026-12-19 · B1-schedule

- Added bilingual scheduled publication of saved Studio settings and content in 0050 with preview, UTC confirmation, cancellation, Founder MFA, revalidation and audited history.

## 2026-12-19 · Pilot-readiness

- Added [docs/PILOT_READINESS.md](docs/PILOT_READINESS.md) covering the synthetic walkthrough, hosted gates, deferred scope and guarded upgrade from 0006 to 0050.

## 2026-12-19 · Demo-start

- Implemented the isolated local demo shell with all six synthetic identities, the real bilingual Spiral and Studio, versioned disk persistence, seeded wallet reads and a reset button.

## 2026-12-19 · Demo-report

- Completed the interactive catalog reporting lifecycle using the existing application UI and new demo-only handlers.

## 2026-12-19 · Demo-discovery

- Completed the isolated Open Discovery lifecycle with photo intake, independent consent-gated publication, peer estimates and questions, contributor replies and final energy decisions.

## 2026-12-19 · Demo-wallet

- Added persistent demo transfers with integer thousandths, exact recipient lookup, balance checks, single receipt on replay and bilingual counterparty history.

## 2026-12-19 · Demo-governance

- Added seeded bilingual proposals and the local proposal lifecycle with private drafts, Founder publication, frozen linear, earned, equal and square-root weights, voting deadlines, results and implementation status.

## 2026-12-19 · Demo-studio

- Added editable demo Currency Policy with versioning, conversion previews and confirmation, plus persistent catalog drafts, previews and publication.

## 2026-12-19 · Demo-account

- Added an Account photo section using the existing report and Discovery histories, consent-filtered read-only profile cards, private persistent notifications, two staged Spiral photographs and explicit selector option contrast.

## 2026-12-19 · Demo-usability

- Organized Founder controls into linked sections, widened the desktop workspace, improved bilingual text direction and localized the readable demo identity picker.

## 2026-12-19 · Demo-studio-complete

- Connected scheduled Studio publication, cancellation and history, and versioned reusable catalog reward policies to the demo store.

## 2026-12-19 · Demo-discovery-advanced

- Implemented Discovery promotion with exact sample matching, private inactive drafts and publication through the normal action editor.

## 2026-12-19 · Demo-walkthrough-ui

- Added three-step guided editing to the existing advanced action designer, with bilingual step labels and accessible current-step feedback.

## 2026-12-19 · Demo-final-verification

- Verified the simulated lifecycle through a repeatable loopback HTTP test with disposable on-disk legacy state, real JPEG bytes, rate pinning, Discovery promotion, transfer replay, corrections, vote snapshots, scheduled publication on restart and consent withdrawal.

## 2026-12-20 · Demo-walkthrough-blockers

- Restored estimates for older standalone action limits and SQL-compatible named fields. Aligned demo proof size with browser processing, changed the lifetime demo receipt count to a UTC-day quota and preserved old evidence. Added stage-specific upload messages, visible calculation results, proof-inspection guidance, a decision receipt and readable focused step labels in the shared interface.
- Added a frozen configuration from the real 34ec301 Studio and loopback Chromium regressions to the combined verifier. Recorded the approved follow-up product decisions for Founder review.

## 2026-12-20 · Walkthrough-visual

- Brought catalog reporting to the front of the member Report screen, added an MFA-gated Founder operation dashboard with six linked queues, and applied a wider responsive light presentation with bilingual labels and the existing dark/theme support.
- Confirmed sequential Discovery assessment submission through Chromium, preserved existing conversion history, and added the real-interface regression. Updated browser navigation expectations and saved four review screenshots. No migration or hosted change.

## 2026-12-21 · Visual-redesign-1

- Recorded the approved visual, interface-copy, research-priority and recovery-boundary decisions. Applied the visual system to member reporting and Founder operational review without changing approval, accounting or privacy rules.
