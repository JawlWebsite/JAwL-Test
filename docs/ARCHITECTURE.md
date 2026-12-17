# Architecture and implementation record
- Writes go only through security-definer database functions; clients get read access under RLS.
- Kept separate: assets/ledger (reward points); monetary entitlements (none; assets.redeemable is forced false, enabling needs a reviewed migration); environmental metrics (Phase C, each with an accounting boundary, never summed across boundaries); voting power (Phase E, snapshots).
- Config: immutable versions; rollback publishes a copy and touches no activity tables. Phase B adds drafts, validation per section, preview, import/export.
- Communities: founder, assets, ledger and config are per community.
- Record: 0001 core tables; 0002 Phase A functions, RLS, tests.
- Limits: username login uses <username>@users.jawl.invalid, so linking a real email later needs a lookup step. Public Supabase sign-up must stay disabled. Founder MFA is checked as session level aal2.
- 0003: active branch/asset check, unrounded amounts, invitations, recovery codes, rate limits, public config, founder recovery.
- Edge Functions: register, recover (logic in handler.js, shared serve.ts). Secrets add TURNSTILE_SECRET.
- Open risks: client IP comes from x-forwarded-for; per-username recovery limit allows temporary lockout by others; orphan_auth_users() lists leftovers but nothing schedules cleanup.
