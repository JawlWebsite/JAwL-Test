# Working on JAwL with Codex or Claude

## Start or resume
1. Read this file, PROGRESS.md, TASKS.md and recent CHANGELOG.md entries. Read docs/SPEC.md and docs/DECISIONS.md before implementation. Preserve the entire original 85-section spec unchanged. Apply the latest explicit founder answers in DECISIONS, including the five invitation modes. Record new approved decisions separately from proposals.
2. Run `git status -sb`, `git fetch origin`, `git branch -vv` and `git log -5 --oneline --decorate`. Use the development branch named in PROGRESS, tracking its remote. On a clean checkout use `git pull --ff-only`. Preserve uncommitted work. If histories diverge, inspect both sides and reconcile without discarding changes. Never work on or push to main. A main push or manual Pages workflow can deploy.
3. Check the current claim and commits since the checkpoint. Claim one open ID in TASKS with agent, scope and base SHA. Commit and push the claim to the shared development branch before overlapping sessions. If rejected, fetch and recheck ownership. Never take another active claim without handover. Offline, keep local commits and report the unsynced branch before switching agents.
4. Continue approved work autonomously in §84 order, starting with safety issues. Isolate unresolved decisions and continue independent work. Document assumptions. Do not enable financial features, real external connections or extra privileged roles.

## Invariants
- No live Supabase changes or website deployment without explicit founder approval for that operation. Never reset a database, delete existing users, balances or history, overwrite published settings with defaults, or use real data in tests. The original fresh-install decision never authorizes a reset.
- Preserve migrations 0001–0006 byte for byte. Number migrations sequentially from 0007 onward. Check the latest file and PROGRESS.md before adding one. Check filenames and actual schema as 0006 lacks a schema_migrations row. Prefer additive changes, test populated upgrades and fresh installs, document compatibility, backup and recovery. Never rerun bootstrap on an existing project.
- Enforce access in SQL/RLS and trusted services, with live sessions, community isolation and MFA for founder administration. Keep secrets out of Git, logs, exports and VITE_* variables. Keep photos private by default. Keep measurements, ledger and voting separate. Preserve snapshots and use audited corrections.
- One founder per community, no self-reward. Active members may propose regardless of balance. Hebrew RTL default and full English LTR. Routine supported changes belong in Founder Studio and must persist without SQL, code or redeployment. Test as founder and ordinary member.

## Verify and hand over
Use Node 22.12+ or current LTS. Run `npm ci`, `npm test`, `npm run build`, then `sh tests/run.sh` as a non-root user with PostgreSQL server and client tools on PATH (e.g. prepend `$(pg_config --bindir)`). Also run `sh tests/privileges.sh` and review every difference from tests/expected_privileges.txt before editing the baseline. Log each intentional grant in docs/proposals/README.md. Both runners create temporary local clusters. Never point tests at an existing database. Use synthetic fixtures. SMOKE_TESTS.md requires a separate isolated installation. Record skipped checks explicitly.

Update TASKS status and release or transfer the claim. Update PROGRESS with branch, tested base, changed files, results, limitations, blockers and exact next step. Append CHANGELOG and relevant guides. Review `git diff --check` and staged changes for scope and secrets. Commit with task ID, push only the development branch, verify remote SHA and clean status. Report SHA, checks and next ID. The latest shared commit is the checkpoint. No ZIP or prior chat is needed.

Run `npm run test:browser` after frontend changes. Install Playwright Chromium or set CHROMIUM_PATH to the local Chromium executable. The suite starts its own localhost Vite server on port 4185 and mocks Auth, Turnstile and API responses.

Check server code with Deno 2 using `deno check --node-modules-dir=none --no-lock supabase/functions/{register,recover,photo}/index.ts` in Bash, then `deno test --node-modules-dir=none --no-lock tests/photo.test.ts`. These tests use synthetic image bytes and no hosted data.
