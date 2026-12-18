> Historical audit through 225721a. Read the [current reconciliation](../../../TASKS.md#audit-reconciliation) before using these findings. Historical instructions and counts are superseded.

# Release candidate and deployment review (candidate 0001-0025 at 4524b6a; re-run on 225721a with 0026-0027)
The order-guard gap (R1) is unchanged at 225721a; the upgrade is now 21 manual files (0007-0027).
Scope: docs/RELEASE_CANDIDATE.md, SETUP.md, ops/*.sql, ops/package.py, deploy.yml; plus my own local rehearsal (tests/migration_order.sh). Hosted environments not touched. Codex's own claim "production release on hold" is correct and I agree with every blocker it lists.

## What is solid
- ops/preflight, postflight and reconcile contain no write statements; reconcile compares each balance with ledger movements.
- Re-running any already applied migration is refused, so a double paste is safe (tested: every file 0007-0027).
- Ordered upgrade from the 0006 state to 0025 applies cleanly on a fresh local database (also covered by upgrade.sql with populated rows).
- Package script excludes .env files and writes REVISION and SHA256SUMS (read, not run).
- Release doc forbids resets, destructive changes, and bootstrap re-runs; rollback is restore, not undo.

## Findings (priority order)
**R1 High - no migration order guard.** Skipping 0007 lets 0008 apply and records version 8 with 7 missing. Skipping 0012 lets 0013-0020 commit before 0021 fails: eight files of mixed state to untangle. The live upgrade is 21 manual files at 225721a (19 at 4524b6a). Each file runs in its own transaction, so nothing rolls back the earlier ones. Fix before the first live upgrade: each file starts with a check that the previous version is recorded and its own is not (clear error text), or ship one guarded bundle. Test: `sh tests/migration_order.sh` (2 XFAIL today, STRICT=1 enforces).
**R2 High - no owner-level upgrade track.** The runbook assumes psql services, a named operator/reviewer/rollback contact, GPG-encrypted archives and ingress controls. The owner works on Windows with the Supabase SQL Editor and the CLI. Provide a second, short track for the isolated test project (at 0006 now): backup, paste order with the guard from R1, postflight by paste, three function deploys, then deploy. Keep the full runbook for real data.
**R3 Medium - accidental deployment.** deploy.yml deploys on every push to main and can be started manually from any ref. Merging dev to main before database and Edge upgrades would put a frontend that calls missing RPCs on the live test site. For the pilot, remove the push trigger (manual run only) or protect main, and confirm the github-pages environment only allows main.
**R4 Medium - "pause all writes" is not achievable as written.** On hosted Supabase there is no single switch for REST, Auth and Storage. Realistic options: set registration to closed, announce a window, accept that synthetic-only test data makes a short race harmless; for real data decide the method and record it. Do not leave the step as an unverifiable checkbox.
**R5 Medium - backup and restore not rehearsed (A4-live).** Local encrypted restore only. Auth schema and Storage objects restore untested. Mandatory before real users.
**R6 Medium - secrets and settings inventory.** The runbook checks Edge secrets generally; list every required secret and dashboard setting in one table (Turnstile, trusted proxy key, allowed origin, JWT lifetime, MFA, redirect URLs, bucket privacy) with a "how to check" column, so a missed setting is visible.
**R7 Low - SETUP.md is the 25-file paste list.** Workable only if R1 lands. After a long paste session an owner needs a single "which version am I at, which file is next" query (the table lists versions; a helper that prints the next file name is cheap).
**R8 Low - post-upgrade functional smoke.** SMOKE_TESTS.md exists; add the new capabilities (report with photo, approval, transfer, Spiral guest view, proposal vote, Studio publish/restore) as an owner checklist with expected results.

## Data preservation (owner priority 2)
Local evidence is good: upgrade.sql (11 populated tables 0006 to HEAD), preservation.sql, immutable history tables, no drop table, truncate or delete statements found in migrations 0007-0025 (grep). Unproven: hosted behaviour, Auth restore, Storage restore, per-balance reconciliation on live data.

## Practical usability verdict
Not yet usable by the owner alone for upgrades. Fixable with R1 and R2 without changing application code.
