# Orphaned authentication accounts (draft)
Situation: username sign-up creates an Auth user first, then the profile. A1 now keeps the Auth user if the profile step is uncertain so the person can resume. `orphan_auth_users()` (0003) lists synthetic-address users with no profile older than one hour.
## Proposal
- Report only by default: founder screen lists count and ages (not passwords or addresses) via a service-side function.
- Deletion is a separate founder action (aal2, confirm dialog, dry run first). Eligible only if ALL: internal-domain address, no profile, no membership, no ledger/ballot/report rows, never signed in, older than 30 days. Cap 50 per run. Skips anything not clearly orphaned. Audit row with count and Auth ids only.
- Never touches users with a profile, never cascades into community data.
## Tests
Eligible vs each excluded case, resumed registration within the window, concurrent run with registration (user registers while cleanup runs), aal1/member denial, audit has no secrets, dry run deletes nothing.
## Open point
Hosted Auth admin delete behaviour and sign-in timestamp fields need an isolated Supabase check.
