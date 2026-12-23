For Codex, only after the Founder approves the policy decisions in docs/proposals/claude-recovery/HANDOVER_V2.md:
1. Copy DRAFT_recovery_v2.sql to the next free migration number; replace the opening comment with the exact predecessor check and add the schema_migrations insert.
2. Move tests/recovery_v2.* into tests/, hook into run.sh, regenerate tests/expected_privileges.txt and review it.
3. Deploy assist/ as an Edge function (fix the serve.ts import path); add a scheduled worker that calls recovery_pending_revocations, revoke_sessions and finish_recovery(req,true,true).
4. Hosted smoke tests before enabling (settings enabled=false by default).
