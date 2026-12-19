Integration for Codex (when ready; not before OD3 is released):
1. Copy DRAFT_assisted_recovery.sql to the next free migration number; change the guard to `max(version)=N-1` and add `insert into schema_migrations values(N)` like other migrations; keep `schema extensions` for pgcrypto.
2. Move tests into tests/ and hook into run.sh; regenerate tests/expected_privileges.txt (UPDATE=1) and review: 4 functions for authenticated (set_recovery_verifier, list_recovery_requests, decide_recovery, orphan_report), 2 for service_role (request_recovery, redeem_recovery).
3. Deploy supabase/functions/assist (copy assist/ there; fix the serve.ts import path) after the migration; add secrets as for recover.
4. Do not apply the draft to hosted Supabase before the hosted checks in handover item 3.
Baseline for this draft: c5b2e00. The A2-client patch (claude-a2-client.mbox) is independent and applies on c5b2e00.
