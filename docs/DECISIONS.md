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

## Founder-approved visual and content policy · 2026-12-21

- The JAwL mobile mockup sets the visual direction: organic environmental identity, natural green and warm cream, restrained gradients, rounded surfaces, clear numbers and primary actions. It is a visual reference only; illustrated features and statistics are not approved requirements.
- New free-form interface copy, slogans, promotional statements and environmental claims require explicit Founder approval. Preserve approved bilingual functional labels. The mockup phrases “משפיעים בגדול” and “משפיעים באמת על הסביבה” are excluded.
- Environmental reward research currently prioritizes direct, measurable energy savings from realistic behavioral substitution. This does not approve any research dataset, coefficient or catalog action.
- A person who loses a password and all established recovery methods has no entitlement to an additional security bypass. Existing approved recovery rules remain in force; this clarification starts no recovery implementation.

## Release preparation decisions · 2026-12-23

- Assisted recovery v2 is deferred from this release.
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

**Current limits (Founder, 2026-12-26).** These override the list above until the Founder lifts them:
- Leave JAwLive alone.
- On JAwL-Test keep the Data API and registration off. Turning either on, and any other step of reopening, needs the Founder's explicit approval. Deploying photo, verify-proof and recover after the Founder enters the settings is already approved.
- Applying migration 0053 to a hosted project needs the Founder's explicit approval.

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
