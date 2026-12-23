# Assisted recovery v2: handover (milestone 1, backend)
Baseline: dev/reconciliation 5d6a4f4 (migrations through 0050). Draft is unnumbered, outside supabase/migrations, NOT approved, off by default. Nothing deployed, merged or run on hosted Supabase. The v1 design (claude-recovery-wip-preserved.zip, Founder-visible token) is REJECTED and must not be integrated.
## Model
Founder authorizes only. Ownership is proven by the member signing a server challenge with a private key only the member holds, registered beforehand while logged in. Works for username-only accounts; no email needed. Three separate steps: authorization -> proof consumption -> confirmed reset. Members without a registered key cannot be recovered (deny).
## Review blockers (recovery-review-19.md) and how each is addressed
| Blocker | Resolution | Test |
|---|---|---|
| Founder must never get a usable credential | authorize_recovery returns only a status; no token/secret column exists; the public key and nonce never reach the Founder UI | column check, status-only result |
| Proof must be independent and member-controlled | key registered earlier (cooling-off), ECDSA P-256 signature over a server nonce verified in the Edge function; username or a typed channel proves nothing | 10 Node tests with real WebCrypto keys |
| Revalidate identity/membership at redemption | one function (recovery_eligible) at request, authorization, challenge and consumption under row locks; Founder of any community excluded; null flags refused | suspension, identity change, other-community Founder, expiry |
| Invalidate on verifier/identity change | triggers on memberships and profiles, key replacement, and disabling recovery invalidate open/authorized requests | key change, suspension, auth id change, disable |
| Separate authorization / consumption / confirmed reset; Auth and revocation failures | states open, authorized, consumed, revocation_pending, completed, uncertain, failed; completion only after password AND session revocation are confirmed; retry limit 3; consumed >10 min without confirmation becomes uncertain; recovery_pending_revocations() lists work for a worker | retry, failed revocation, uncertain, third failure |
| Concurrency | unique active request per member, row locks | 10 parallel: first requests from no row (1 row), authorizations (1), consumptions (1), confirmations (1, one notice) |
| Preservation | no function touches ledger, balances, memberships, profiles, ballots | fingerprint of ledger, balances, memberships, profiles, proposals, vote_weights, ballots unchanged |
| Orphans | counts only, MFA, nothing deleted | counts, no ids, auth.users count unchanged |
| pgcrypto placement | no longer needed (nonce from gen_random_uuid, sha256 built in) | runs without the extension |
| Exact predecessor guard | left to Codex after approval | n/a |
## Test results (local isolated PostgreSQL, synthetic data, baseline 5d6a4f4)
SQL suite `sh drafts/a2-recovery-v2/tests/recovery_v2.sh`: 64 PASS, exit 0 (script now exits non-zero on any failed check or SQL error). Edge handler `node --test drafts/a2-recovery-v2/assist.test.mjs`: 10 pass. Deno type check of assist/index.ts: ok.
NOT covered: populated reports, discovery records, Storage, linked identities, hosted Auth behaviour (auth.sessions access, admin API), real browser signing, CAPTCHA/quotas on hosted, privilege snapshot (new functions: authenticated 6, service_role 6), notice kinds in the client (recoveryKeySet, recoveryCompleted).
## Unresolved product decisions (nothing here is approved)
1. Approve this model at all (requires prior key registration)? 2. Key custody for members (downloaded file, password manager, printed code). 3. Cooling period (7 days default, test used 2), authorization window (4 h), request expiry (14 d): provisional. 4. Retention of the 200-character note (history is append-only). 5. Who runs the revocation worker and how often. 6. Whether Founder recognition may ever replace the key (this draft: no). 7. Notice delivery: in-app only; a locked-out member sees notices at next login.
## Remaining work
Client: key creation (WebCrypto, download), request, challenge, signed redemption, Founder queue and settings, orphan report, Hebrew RTL and English, browser tests. Edge: scheduled revocation retry. Docs: MIGRATIONS, RELEASE_CANDIDATE, SMOKE_TESTS. Hosted smoke tests after approval.
