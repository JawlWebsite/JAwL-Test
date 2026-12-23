# Assisted recovery v2 (checkpoint m2a2) · reviewed and deferred · 2026-12-23

**INCOMPLETE. Not approved, not integrated, not numbered.** The Founder agreed on 2026-12-23 to defer it from this release. The draft is preserved on `wip/claude-recovery-v2-71cb376`. Do not merge, deploy or number it. It replaces the rejected v1 design on `wip/claude-assisted-76b21b0`, which stays unchanged.

Source: `claude-recovery-checkpoint-v2-m2a2.zip`, SHA-256 `166256dab7c16381a5ed2cec043df6cbbdea5a6c0f63e73c234f7c94d7a7e840`. The WIP branch holds its files as supplied. The package's edit to CLAUDE.md was left out on the Founder's instruction.

## What holds up

- The Founder only authorizes a request and receives a status, never a key, token or password. Ownership is an ECDSA signature by a key the member registered earlier. This resolves the §26 objection to v1.
- Applied to 71cb376 (schema 0051) in a disposable clone on PostgreSQL 17.12: 64 SQL checks, 9 concurrency checks and 10 handler tests passed, and the Deno type check passed.
- Off by default. It would add 12 function grants (6 authenticated, 6 service_role) and no client table access.

## Defects to fix before any integration

Handler findings were reproduced with mocks, database findings on a disposable PostgreSQL 17.12 cluster.

1. **Old sessions can survive a password change.** If the Auth reply is lost, the handler records `password_ok=false` and never calls revoke_sessions, although the password may have changed. supabase-js returns such a network failure as `{ error }` instead of throwing, so the member even sees a definite `recovery_failed_try_again`. Revoke on every outcome after the update is attempted, as `recover` does, and record an unknown outcome separately.
2. **An interrupted request is never cleaned up.** If the function stops after the password change, the request moves from `consumed` to `uncertain` after ten minutes. Sessions and old recovery codes remain usable and recovery_pending_revocations does not list it.
3. **Recovery can be blocked without a CAPTCHA.** `redeem` skips the CAPTCHA and charges its quota before checking the signature. Five junk calls lock one username for the hour. Without a trusted proxy, 60 junk calls lock everyone.
4. **An authorization can be exhausted by a stranger.** Five challenges requested with only the username, each after a CAPTCHA, leave the member with none for that authorization.

From reading only: set_recovery_key needs a live session but no password, so a stolen session could register a key. The cooling period, notice and Founder authorization reduce that risk.

## Missing

Member and Founder screens in both languages, a worker for pending revocations, privilege baseline review, tests with populated reports and discoveries, runbook and smoke entries, and hosted Auth verification.

## Why it was deferred

A member must save a key in advance, as they already must with recovery codes. Someone who loses everything stays locked out, consistent with the decision of 2026-12-21. The gain does not justify a further migration, a fifth Edge Function and a scheduled worker in this release. The policy questions in the draft's HANDOVER_V2.md stay open: key custody, cooling period, authorization window, request expiry and notice delivery.
