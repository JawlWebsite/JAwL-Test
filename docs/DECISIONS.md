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
