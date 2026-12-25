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

## Founder approval rules · 2026-12-25 · approved

The Founder's guidelines document ("הנחיות פרויקט JAwL", kept by the Founder in Claude) is the source of these rules. Change it there first, then here. Where this section and an earlier entry differ, this section wins.

**May run without asking the Founder** (report afterwards):
1. Read-only queries on JAwL-Test and JAwLive.
2. Changes on JAwL-Test and JAwLive (migrations, dashboard settings, Edge Functions) while neither holds real data. This supersedes "hosted changes still need explicit approval for the named target" in the 2026-12-23 entry. It ends for a project as soon as real data enters it.
3. The JAwL-Test 0006 upgrade without an export from the Founder's computer, once a snapshot of the database schema is committed to the repository first. This supersedes the encrypted export and local restore in the 2026-12-23 entry, for JAwL-Test only.
4. Code work on dev/reconciliation within AGENTS.md, SPEC and these decisions: TASKS.md items, fixes, tests, security, docs, additive migrations, and pushes to dev/reconciliation.
5. Opening draft pull requests to main. Merging stays with the Founder.
6. Writing proposals in docs/proposals. A proposal is not a decision.

**Always needs the Founder's explicit approval:**
- Merging or pushing to main, and any GitHub Pages deployment.
- Any change to a Supabase project once it holds real data.
- Resetting a database, rerunning bootstrap, or deleting users, balances or history, in any environment.
- Inviting real members, opening registration, or messaging anyone outside the project.
- Any spending (including Supabase Pro), creating or rotating keys and secrets, and account or permission security.
- New scientific factors or reward rates, new permissions or roles, any monetary feature, and TASKS items marked as waiting for Founder review.
- New free-form interface copy, environmental claims, and privacy or consent wording.
- Changing SPEC.md, recording a new decision here, or changing these rules.

## Founder product direction · 2026-12-25 · approved

- **Approval in two stages.** Stage one: the Founder approves alone, as implemented. Stage two: a later governance proposal hands approval to the members. A governance vote sets the conditions for that transition. No code change yet.
- **Transfers.** Transfers between members stay allowed in stage one, within the Founder approval rules above. Transfer rules are developed in parallel, for example a ratio between the JAwL a member created and the amounts they may send and receive. Any such rule is a proposal until the Founder approves it.
