# Review of spec v1.0
## Conflicts and limits -> proposed resolution
1. GitHub Pages has no server routing/headers -> hash routes; OAuth PKCE returns to the root URL (19,22,25).
2. Free hosting tiers may pause and lack automatic backups; conflicts with 12/15 -> scheduled off-site DB + Storage backup before real users.
3. Username accounts vs email verification -> create them server-side as pre-confirmed synthetic identities; real email signups still verify.
4. Signed photo URLs outlive consent withdrawal (52) -> very short expiry; random paths with no user id.
5. Append-only ledger vs account deletion (50) -> erase personal data, keep pseudonymous ledger rows.
6. Car/bus figures look like fuel energy, appliances are electricity (31,35) -> store accounting boundary; show totals per boundary as well as overall.
7. Founder cannot self-reward (36) -> founder's own actions earn nothing while there is one approver.
8. Formula preview vs approval could diverge -> one evaluator, in the database, over a JSON expression tree.
9. Square-root/equal voting reward duplicate accounts (47) -> founder approval required; UI warns.
10. Continuous claims (standby, LED) invite inflation -> per-day caps per action.
11. MFA loss could lock out the only Founder (36) -> enrol two authenticators; documented owner-only recovery.
## Missing decisions (defaults used until changed)
- Precision: 3 decimals. Accounts are global; membership and roles are per community.
- Founder may vote with JAwL received by transfer.
- Default language Hebrew. Minimum age and privacy-law review: undecided.
## Open (owner)
- Master rank (earlier design: only Masters propose) vs spec 37/45 (every member proposes). Default: spec.
- Existing Artifact/Excel/Form balances: spec says fresh project; earlier plan says migrate. Default: fresh, with a later one-time audited "opening balance" import.

## Owner answers (supersede "Open" above)
- Every active member may propose. Balance = voting power only, never permissions.
- Master: configurable future role, inactive. Founder later defines criteria, permissions, appoints and revokes without code.
- Fresh database; keep a future validated, audited import possible.
- Hebrew default, full English. One Founder per community; initially the owner, sole approver.
- Approved: proposed resolutions, roadmap, per-boundary energy totals, backup/privacy/deletion/preservation principles, tests in every phase.

## Phase A review (authoritative with SPEC.md)
- Modes: approval (default), open, invite, closed. A valid invitation gives PENDING (founder stays sole approver); owner may change this.
- One policy function (register_profile) for username, email and Google. Email/Google stay disabled until configured.
- Guests read only data.public; active members also data.members; all else private.
- Founder recovery (owner only, via Supabase project access; protect that account with MFA):
  lost authenticator only: remove the MFA factor for the founder user, enrol again.
  lost account: create a new auth user with a profile-free id, run select recover_founder(community, new_id, 'reason').

## Invitations (approved)
Modes: approval (default), open, invite (+approval), invite_open (automatic), closed. Each code: expiry, max uses, revocation, approval override (empty = follow mode). Founder-wide reads and operations require MFA level aal2.

## Before first live test
- Database access requires a live session (me() checks auth.sessions), so revocation is immediate for data. The token itself stays cryptographically valid until expiry: any future Edge Function or Storage policy must use me() too.
- Email/Google are optional and off; enabling them requires public sign-up ON. Risk to review then: someone could occupy a username's internal address through public sign-up.
- Adding a real email to a username-only account is not supported (would break username login). Google linking is offered.

## Founder approval · Open Environmental Action Discovery and Community Energy Assessment · 2026-12-18

Approved product scope, effective immediately. This extends the original 85 sections. See the marked additions in SPEC §§27–28, 30, 32–35, 40, 43, 52–54, 75, 77–80 and TASKS discovery milestones. Approval of scope does not authorize a live change.

1. Active members can submit just a photograph and free-text description. No catalog action, formula, quantity or energy estimate is required.
2. Founder publication moderation and Founder energy approval are independent. For discovery, the approved-action condition in §52 means the Founder has reviewed the submission for publication. The original catalog workflow remains supported.
3. With contributor consent a publication-approved photo can enter the Spiral before measurement. Guest consent remains additional.
4. Represent unknown energy and reward as absent or null. Display “Energy assessment pending” / “הערכת החיסכון באנרגיה ממתינה לבדיקה”. Zero is a known quantity.
5. From an authorized photo detail view, active members can propose physical joules, formula, measurements, assumptions, scientific references and explanatory comments, or ask for more information without guessing a number. This scoped scientific exchange is the only exception here to §28’s general comment restriction.
6. Keep multiple independent submissions. Assessors cannot approve, issue rewards or change balances.
7. The Founder can approve, reject, revise or combine submissions or calculate independently. Preserve originals, source links, reasoning and decisions.
8. Only explicit Founder energy approval can award the original contributor JAwL Energy using an approved versioned conversion and reward policy. Publication, voting and community estimates never issue units.
9. Prevent self-awards, tampering, multiple issuance and duplicate counting. Preserve immutable assessment, approval and ledger history.
10. Update the same Spiral entry on energy approval. Never duplicate the photograph.
11. Rejected or scientifically undetermined energy does not remove an authorized photograph. Private submissions can be assessed independently.
12. Founder Studio can turn a successfully assessed discovery into a reusable catalog definition with formula, coefficients, measurement units, references and evidence requirements. Review a draft before publishing. Never run submitted text as code.
13. Provide no-code controls for assessment participation, permissions, moderation, notifications and community assessment settings within the security invariants.
14. Retain private defaults, consent withdrawal, moderation, safe photo processing and anonymous guest projections. Submission text, assessment details and private metadata are not public by default.
15. Provide Hebrew RTL and English LTR throughout, including accessibility, status, errors, notices and confirmations.

Gemini Neon research remains unapproved for production use. No new scientific factor, reward rate, membership privilege or live access is authorized by this decision.

## Founder amendment · Global Currency Policy

The Founder may publish a global number of physical joules per JAwL Energy after MFA, preview and explicit confirmation. Start at 1,000. Both catalog reports and Open Discovery pin the current version at submission. Physical joules, review requirements, rounding and reward limits remain separate. Preserve pending and historical records, balances, approved awards and voting snapshots. This supersedes fixed conversion and action-specific rates for future submissions. No overrides, scheduling or automatic governance changes. Keep the original specification intact.

## Founder walkthrough decisions · 2026-12-20 · approved, awaiting implementation

- Separate operational community management from Studio configuration. Give each pending report, photo, energy assessment, contributor reply, proposal and membership request a direct route to its record and action. The member overview should show balance, unread notices, requests, pending reports and personal photo thumbnails with statuses. Notices should identify the event and link to its record. Show submission, publication approval and energy approval dates independently. Open Report on new activity, Governance on proposal creation with active votes accessible, Wallet on balance and Account on overview. Collapse secondary filters and support readable RTL and LTR layouts.
- Allow an active member to find eligible transfer recipients by permitted display name, partial name or username. Require explicit selection and confirmation. Limit results and identifying details to prevent unauthorized enumeration.
- The Founder may grant or revoke three independent per-member permissions through MFA-protected Studio controls. All default off. They cover automatic approval of catalog reports, automatic issuance under approved formulas and reward policies, and automatic photo publication with explicit sharing consent. Membership and these grants convey no administrative authority. Unknown-energy discoveries still require a Founder energy decision.
- Enforce those grants at the server. Reward issuance requires an approved report and the applicable issuance authority. Report approval alone creates no automatic credit. Require photographic evidence, duplicate checks, limits, immutable history, pinned policy versions and preserved voting snapshots. Audit grants, revocations and automatic decisions. Use atomic, idempotent operations. Revocation applies prospectively. Before implementation, settle the timing of issuance when a member has issuance permission only and a Founder manually approves a report. No new trust tiers are approved.
- For new environmental reports, preselect community sharing, display that choice before submission and allow opt-out. Guest sharing defaults off. Preserve all saved choices. Photo publication remains a separate decision subject to the applicable consent and permission.

The current checkpoint addresses functional walkthrough blockers only. Founder review precedes implementation of the dashboard, recipient search, trusted permissions and sharing-default changes.

## Minimal coding for later changes · 2026-12-27 · Founder decision

- This is a basic project rule. What the Founder can change belongs in Founder Studio. What only code can change is built so that a later change needs as little coding as possible.
- In practice: one data definition for each option, limit, default and list, shared components and checks that read it, and extension of existing mechanisms. Security checks, history and tests are not reduced for this.
- The Founder asked again on 2026-12-27 that as many things as possible can be changed directly in Founder Studio, as long as this does not get in the way of the interface.
- Approved on 2026-12-28 for building: three Studio settings. One field for the name of the points, shown across the site without changing balances or history. The desktop menu at the side or above. An uploaded logo in place of the coin in the header. The phone app icon stays the coin.

## Community tab · 2026-12-27 · Founder decision

- One new Community tab will hold a forum, a knowledge library and a reuse store ("מאגר הזבל"), built in that order. The forum replaces "Do not implement comments" in SPEC §28 for forum discussions only. Likes, photo comments and private messages stay excluded.
- The Founder changes the rules of each part without code, with versions and restoration. Existing discussions and approved loans keep their terms.
- Forum default: every active member may start topics and reply, without prior approval, within a daily limit.
- Reuse store, approved 2026-12-27: a member offers an object with a photo, the Founder confirms receipt, and members ask to borrow it until a date or to keep it. Approval may be automatic. The Founder confirms returns, late objects are marked for the Founder and the borrower, and a line forms while an object is out. Members see whether an object is available. Only the Founder sees who holds it. Photos are shown to active members only.
- The reuse store holds objects only, without money. The treasury in SPEC §59 stays inactive.
- A workshop may require a JAwL balance. Nothing is charged.
- Knowledge library, approved 2026-12-27: articles, guides and links by topic, suggested by members and published by the Founder. Workshops have a date, seats, registration, an optional JAwL balance and a waiting list that fills a freed seat in order. Meeting details are shown only to registered members, the host and the Founder. An item can open a forum discussion.
- Discussions and items can lead to proposals. The Founder carries out a passed decision and the change is linked to it. A vote never changes settings by itself.
- The second Claude session builds the forum including migration 0055, with local testing only. Applying it to a hosted project needs separate approval.

## First catalog actions · 2026-12-27 · Founder decision

- The first catalog list has six actions: air drying instead of a conventional dryer, air drying instead of a heat pump dryer, a cold wash, walking instead of driving, cycling instead of driving, and measured electricity saved. The cap is 20,000 JAwL per report for each. Details are in docs/proposals/action-catalog-draft.md.
- On 2026-12-28 the Founder approved publication on JAwL-Test of cold wash, walking, cycling and measured electricity, with the approved numbers. The heat pump dryer is held back until the Founder decides. The conventional dryer was already published.
- Later on 2026-12-28 the Founder merged walking and cycling into one action, "Walking or cycling instead of driving". The coefficient, range and cap are unchanged. This replaces the two separate actions above. Publication of measured electricity waits while the Founder reconsiders how savings are proven.
- The Founder declined a dated note in the photo and approved an optional second photo. Later that day the Founder asked for supplementary evidence to stay private and duplicate checks to hold, and to defer the feature if that needs substantial development. The built version meets neither. The Founder then chose to keep it with both limits, because asking for the laundry and the dryer in one photo is unreasonable.
- Evidence guidelines from the Founder on 2026-12-28: the dryer in the first report only, the program and temperature as the main evidence of a cold wash, flexible evidence for walking and cycling without GPS, home, address or exact location, and measured electricity after launch. The exact wording in docs/proposals/proof-rules.md still needs approval.
- The 2026-12-27 decision approves the list and the cap, not publication. The six coefficients were checked against their source pages on 2026-12-27. The Founder can add, hide or change actions and caps in Studio at any time.

## Issuance timing for trusted members · 2026-12-27 · Founder decision

- When a member holds only the automatic issuance permission, points are issued at once when the Founder manually approves the member's catalog report. There is no separate issuance step. This settles the open timing question in the 2026-12-20 walkthrough decisions. All other conditions there are unchanged.

## Sharing default for discoveries · 2026-12-26 · Founder decision

- Environmental discoveries follow the same default as catalog reports: member sharing starts on with a visible opt-out, and guest sharing starts off. This replaces "Sharing is opt-in" in the 2026-12-18 extension of SPEC §32 for the member choice only. Saved choices, Founder publication approval and separate guest consent are unchanged.

## Founder-approved visual and content policy · 2026-12-21

- The JAwL mobile mockup sets the visual direction: organic environmental identity, natural green and warm cream, restrained gradients, rounded surfaces, clear numbers and primary actions. It is a visual reference only; illustrated features and statistics are not approved requirements.
- New free-form interface copy, slogans, promotional statements and environmental claims require explicit Founder approval. Preserve approved bilingual functional labels. The mockup phrases “משפיעים בגדול” and “משפיעים באמת על הסביבה” are excluded.
- Environmental reward research currently prioritizes direct, measurable energy savings from realistic behavioral substitution. This does not approve any research dataset, coefficient or catalog action.
- A person who loses a password and all established recovery methods has no entitlement to an additional security bypass. Existing approved recovery rules remain in force; this clarification starts no recovery implementation.

## Release preparation decisions · 2026-12-23

- Assisted recovery v2 is deferred from this release. Superseded on 2026-12-27, see below.
- For JAwL-Test only, an encrypted export plus a tested local restore replaces the provider backup before the 0006 upgrade. The project holds synthetic accounts only. Real community data still requires the complete backup procedure.
- The Founder states that neither JAwL-Test nor JAwLive holds real data. JAwLive therefore no longer has to stay untouched. This plan includes no work on JAwLive, and hosted changes still need explicit approval for the named target.

## Founder delegation rules · 2026-12-25 · approved

Purpose: let Claude and Claude Code move JAwL development forward on their own, without asking the Founder about each technical step. The delegation covers development and testing only. It does not approve launching to real users.

**Source of authority.** The Founder's approved decisions are binding. The Founder's guidelines document and this repository record them. If the two differ, the Founder's latest explicit decision wins and the record that lags is corrected. Technical state (what is implemented and tested) is read from this repository.

**Allowed without asking** (report afterwards), except where the current limits below say otherwise:
1. Building capabilities to approved requirements, and choosing how. When the goal and requirements are approved, do not ask about the implementation.
2. Technical and architectural decisions that do not contradict the project principles.
3. Code, security, performance, interface and accessibility fixes.
4. Writing and running tests.
5. Creating and running migrations in environments that hold synthetic data only.
6. Changing settings and Edge Functions on JAwL-Test and JAwLive while neither holds real data. The JAwL-Test 0006 upgrade runs without a data backup once a structure-only export is in the repository.
7. Installing, updating and replacing software components that involve no spending and no sensitive permission expansion.
8. Pushing to dev/reconciliation, and opening draft pull requests to main.
9. Updating documentation, work plans and records of decisions already approved.
10. Choosing task order by dependencies, risk and efficiency.

**Current limits (Founder, 2026-12-26, confirmed 2026-12-29).** These override the list above until the Founder lifts them:
- Leave JAwLive alone.
- On JAwL-Test keep the Data API and registration off. Turning either on, and any other step of reopening, needs the Founder's explicit approval. Deploying photo, verify-proof and recover after the Founder enters the settings is already approved.

**Always needs the Founder's explicit approval:**
- Changing the vision, core principles or approved product requirements.
- A new product decision with material consequences. Under earlier decisions this includes new scientific factors or reward rates, and new free-form interface copy or environmental claims.
- Spending money or committing to a paid service.
- Deleting or resetting data or history.
- Any change in an environment that holds real user data.
- Inviting real users or opening public registration.
- Merging or pushing to main, and deploying to GitHub Pages.
- A material change to the approved visual direction, privacy policy, consents or user permissions.
- Changing these delegation rules.

Implementing or recording a decision that is already approved needs no new approval. Only a new decision does.

**Principle: maximum impact for minimum energy.** Avoid duplicate work between agents and repeated checks that add nothing. Use the most suitable and economical model for each task. Prefer simple, safe, extensible solutions and reuse existing work. Prioritise what the pilot needs over future capabilities. Resolve technical uncertainty by checking, not by asking. Batch questions for the Founder, and while one task waits for approval, continue with work that does not depend on it.

**Reporting.** Report briefly: completed work, test results, material failures, and decisions that truly need the Founder. Do not ask for approval to continue work that is within these rules. The Founder owns the project and all final decisions; AI agents only assist. The current work split is in AGENTS.md.

These rules supersede, from 2026-12-25, "hosted changes still need explicit approval for the named target" and the JAwL-Test encrypted export and local restore in the 2026-12-23 entry.

## Founder product direction · 2026-12-25 · approved

- **Conversion rate.** 1,000 J per JAwL is the starting rate, not a fixed constant. The Global Currency Policy above (versioned rate, pinned at submission, preserved history) stays.
- **Approval in two stages.** Stage one: the Founder approves alone, as implemented. Stage two: a later governance proposal hands approval to the members, with transition conditions set by a governance vote. This does not remove the Founder-granted trusted-member permissions approved on 2026-12-20.
- **Transfers.** Allowed in stage one within these rules. Transfer rules, for example a ratio between the JAwL a member created and what they may send and receive, are developed in parallel and stay proposals until the Founder approves them.
- **Founder Studio.** No-code control is an essential requirement: actions, formulas, coefficients, tabs, content, design and governance policy, as the approved specification defines.
- **Future ideas** (schools, a member-run DAO, city batteries, a system for organisations) are direction, not development tasks or launch conditions.

## Recovery help · 2026-12-27

- The Founder approved building and testing a reminder to create recovery codes, and recovery with a one-time code through the Founder if it stays simple. This replaces the clarification that a person who loses every recovery method has no further way back. Proof of ownership is that the Founder identifies the member personally.
- To keep §26, the code travels from the member to the Founder and opens nothing. The key stays in the member's browser. The rejected v1 and deferred v2 drafts are not used.
- Remaining risk: a Founder who is deceived, or who starts a request themselves and approves it, can open a member's login. The approval is logged and the member gets a notice, but the notice does not prevent it.

## Screen after sign-in and menu for members · 2026-12-28 · Founder decision

- On a computer the main menu is at the top for members. The Founder's own menu stays at the side, as decided on 2026-12-27. Studio can change this.
- After sign-in a member sees the report screen, not the Spiral. The default tab in Studio can change this.
- The transfer form is headed "העברת jAwL". This replaces "העברת הג׳אול".

## First screen for guests · 2026-12-28 · Founder decision

- The Spiral is an essential part of the JAwL identity. A person meeting the project for the first time should see the community's activity before being asked to identify.
- On a phone the order is logo and language, then Log in and Register, then the Spiral. Pressing Log in opens the form at once, without scrolling.
- On a computer the Spiral is on the left and the form on the right.
- The Spiral shows the saved energy as one total in "J" in both languages, without another word. Totals by kind stay in the wallet and the reports.

## Trust permissions as built · 2026-12-28

These fill gaps in the decisions of 2026-12-20 and 2026-12-27. The Founder approved the texts and the first, second, fourth and fifth points below on 2026-12-28. The third and sixth describe the implementation.

- With approval but without points, the energy counts at once and the points wait for one press by the Founder. They keep their place in the daily and weekly limits.
- An action without a daily or weekly limit is never approved automatically, because nothing would bound the points.
- "Duplicate" means the existing warning rule: the same member, action version and numbers within 24 hours. A repeated photo is refused for everyone, as before.
- The photo permission also covers open discoveries. When the Founder approves a report personally, the photo box starts ticked for such a member and the Founder can untick it.
- Suspending a member, or making them the Founder, ends their permissions. They do not return by themselves.
- The credit names the Founder who gave the permission. The audit entry has no actor and names the permission.

## Site address · 2026-12-29 · Founder decision

- The new site's address is https://jawlwebsite.github.io/JAwL-Test/ on GitHub Pages. The current app under /JAwLive/ stays as it is.
- This settles the address only. The Supabase project for real members, 0061, the merge to main and each publication still need separate approval. Ordered steps: docs/HOSTING_HE.md.

## Accounts opened in advance and minimum age · 2026-12-29

- The Founder wants accounts for event guests opened in advance, and approved building the tool and a password change form locally. Running the tool on any hosted project needs separate approval.
- Any age may join, with a parent's consent for minors. This settles the minimum age left open above. The site cannot record a parent's consent, so how it is given is still open, as are the other privacy questions and the legal review.
- The Founder wants to credit an action to a member from the Founder dashboard. Decided below.

## Founder credit · 2026-12-29 · Founder decision

- The Founder may record a published action for an active member. The photo is optional, the Founder confirms having asked the member what they would have done otherwise, and the points weigh the same in votes. A person can be credited right after the first entry, not before it.
- Approved for local work only. Installing 0062 needs separate approval.
- Added while building, not a Founder decision: an identical report within 24 hours blocks the credit, the Founder writes what was seen or told, and a photo added this way is never published, because only the member can consent.

## Short report form and credit photo · 2026-12-29 · Founder decision

- The report form keeps only the action, optional notes, one proof photo with replace and remove, the two sharing choices and the send button. No saving is made up. Without a quantity it stays not yet estimated. This replaces the second photo of 2026-12-28 in the form.
- A photo the Founder uploads for a member is published in the Spiral without the member's approval and is linked to the member only after they approve. This replaces the private photo described above.
- Implementation, not a Founder decision: the Founder enters the quantity in the review queue, members' sharing stays preselected as decided on 2026-12-26, the credit photo is for members only, and the member may remove it.
- Approved for local work. Installing 0063 and 0064 needs separate approval.

## Every report counts as one · 2026-12-29 · Founder decision

- The quantity is one in every report, so the member does not fill it in. This replaces "Without a quantity it stays not yet estimated" above wherever one can be counted.
- Later that day the Founder asked for the distance field back. A distance in km is entered by the member, starting from the report default if one is set. Everything else still counts as one.
- Implementation, not a Founder decision: one means one of the action's own unit. A report default set in Studio replaces the one. The form shows what is counted and the action's required statements, which the member confirms by sending. Meter readings, actions with several quantities and questions that need a written or chosen answer still wait for the Founder. The duplicate rule is unchanged, so a second report of the same action version within 24 hours is never approved automatically.

## Simple member screens · 2026-12-29 · Founder request

- Every member tab follows the short report form: one main action, few fields, and the rest one click away. No function or stored data is removed, and issuing, voting, permissions and privacy do not change.
- The Founder may correct the quantity of a report, such as the kilometres of a bicycle ride, in the review queue. This replaces the rule of 0063 that a member's quantity is not changed. The member's original stays in the audit log.
- Implementation, not a Founder decision: a text written in one field gets its first line as the title. Category and type start as the first ones in the Founder's lists, under More options. The condition of a given object stays visible, because an assumed condition could be false. Messages, safety and logout appear only under Account.
- Local work only. The Founder approved installing 0065 on JAwL-Test on 2026-12-29. Publishing the website needs separate approval.

## One jAwL for each approved report · 2026-12-29 · Founder decision

- Each approved report earns one jAwL, whatever it saved. The quantity saved still appears in the personal account and in the community's shared total. A daily limit is set by the Founder. The Founder approved installing 0066 on JAwL-Test on 2026-12-29. The rule itself is not published.
- Implementation, not a Founder decision: the rule is a version of the currency policy, so the Founder can return to a reward by energy, and earlier reports keep their rule. The limit counts sent reports in all actions, so nothing waits that could never be approved. An open discovery follows the same rule and keeps its own limits. A report that saved nothing is not approved automatically. No amount or limit is active until the Founder publishes it.
- Open: balances earned by energy, such as 11,500, stay beside rewards of one and keep their voting weight.

## Welcome screen · 2026-12-30 · Founder decision

- The button after the first sign-in says "Let's do it" in both languages. This replaces "Enter the Energy Spiral" in the spec. The line with the membership status and the introduction is removed.

## Tab order and the reuse store's name · 2026-12-30 · Founder decision

- Report comes first in the menu and the Spiral second. Members start on Report in both languages.
- The reuse store is called "מאגר הזבל" in the Community tab too, not "שימוש חוזר".
