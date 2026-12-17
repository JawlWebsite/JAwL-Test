# JAwL handover

**W1 complete · Phase A incomplete · next A1 unclaimed.** Shared branch `dev/reconciliation` in JawlWebsite/JAwL-Test. Baseline `f41ac94`. The checkpoint SHA is the branch tip (`git log -1 --oneline`). No feature development, deployment or hosted database work in W1.

## Resume in Codex or Claude

Read AGENTS.md, fetch origin, inspect status and switch to the shared branch on a clean checkout. Fast-forward only, review recent commits and confirm the TASKS.md claim. Use the repository as the source of truth. Start A1 with a mocked lost registration response after a successful profile write. Verify the Auth identity survives and retry cannot create a duplicate. Then cover the profile-free session check in SQL. Record evidence and hand over using AGENTS.md.

## What exists

- React/Vite with Hebrew RTL and English LTR, Supabase client and Turnstile. src/App.tsx implements authentication, registration completion, recovery, membership status and first welcome. src/Founder.tsx has TOTP, member decisions, invitations, registration settings and recent version restoration. These screens have not been verified end to end.
- Edge handlers register and recover use privileged server APIs. Email and Google are optional and default off. Keep public sign-up disabled pending provider readiness and internal-address safeguards.
- 0001–0002 establish community, branch, identity, membership, config, role, asset, ledger, balance and audit foundations. 0003 adds recovery, invitation and configuration controls. 0004 adds five modes, per-code overrides, community joining and MFA restrictions. 0005 checks live sessions in me() and tracks welcome. 0006 permits founder welcome while protecting membership. It does not insert version 6 in public.schema_migrations. **Next file is 0007.**
- Founder settings currently publish immediately. Draft editing, preview, CMS, action/formula tools and governance controls remain open. No working Energy submission, photo storage, Spiral, member wallet UI, voting, Connect or PWA yet. See TASKS.md for A1–G2 and future-only boundaries.

## Evidence · 2026-12-17

| Local check | Result | Scope |
| --- | --- | --- |
| npm ci, npm test | 8/8 passed | Node 24.22.3, mocked registration and recovery handlers |
| npm run build | Passed | TypeScript src and Vite production bundle, no Deno runtime check |
| sh tests/run.sh | 50 PASS | PostgreSQL 17.12 with tests/stub.sql, all six migrations. Original 48 checks plus founder welcome and suspension protection |
| SQL coverage | Local only | Selected RLS/MFA, invitations, rollback, ledger constraints, concurrent transfers, recovery race and dump/restore aggregate comparisons |

The stub supplies synthetic sessions. Denial helpers accept any SQL exception. These checks do not establish hosted Auth permissions, exact rejection reasons or full recovery. SMOKE_TESTS.md remains unrun. Browser flows, provider redirects, Turnstile, Edge runtime, actual session claims, backup of Auth and Storage, and Pages delivery remain unverified. Use isolated synthetic data. No live changes without explicit founder approval.
