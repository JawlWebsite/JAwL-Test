# Claude recovery workstream: handover (checkpoint 1)
Baseline: dev/reconciliation c5b2e00 (migrations 0001-0042). No migration number reserved or used. Nothing pushed, merged or deployed.
## Done (draft, unnumbered, outside supabase/migrations)
- drafts/a2-assisted-recovery/DRAFT_assisted_recovery.sql: member verifier (phrase hash + channel note, 7-day cooling-off), recovery_requests (append-only history, one active per member), Founder MFA queue/decision with reason and method, single-use 4-hour token (hash only), service-only request/redeem, session revocation and code retirement on redemption, private notices, audit rows without secrets, orphan_report (counts only, no deletion).
- drafts/a2-assisted-recovery/assist/ (handler.js, index.ts): CAPTCHA, rate limits, neutral answers, uncertain-password handling like recover.
- Tests: drafts/.../tests/assisted_recovery.sh/.sql (39 SQL + 3 concurrency), assist.test.mjs (6).
## Rules honoured
No account deletion, no merge, no transfer. Ledger, balances, memberships, profiles, reports verified byte-identical across the flow. Founder never sees or chooses a password. Founder account is excluded (owner SQL path stays).
## Not done yet
1. Client: guest request form, token redemption form, member verifier setting, Founder Studio queue + orphan report (Hebrew RTL/English), i18n for notice kinds verifierSet and recoveryRedeemed, browser tests.
2. Interrupted-registration resumption already exists (A1, complete_registration); add a Founder-visible link from the orphan report and a browser test.
3. Privilege snapshot, docs (MIGRATIONS, RELEASE_CANDIDATE, SMOKE_TESTS, SETUP) and hosted verification (pgcrypto schema name, auth.sessions access) after Codex numbers the migration.
## Product decisions needed (defaults used)
- Verifier cooling-off 7 days, token lifetime 4 hours, open request expiry 14 days.
- Whether a Founder-approved recovery should notify the member by any channel besides the Founder handing over the token (none exists without email).
- Whether orphaned login deletion is ever wanted (owner said reporting only for now; nothing built).
