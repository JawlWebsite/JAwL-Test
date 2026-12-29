# Upgrade the isolated JAwL test project on Windows

Only for an approved rehearsal with invented accounts at 0006. If anyone uses the site for real activity, stop and use the [full runbook](RELEASE_CANDIDATE.md). Keep the original project intact. Never reset it, run bootstrap again or use FRESH_INSTALL.sql on an existing project.

## Before opening SQL Editor

1. Compare the GitHub commit with REVISION in the extracted release. In PowerShell run `Get-FileHash .\candidate.zip` using your actual ZIP name. Compare the full SHA256 with the trusted release handover. Stop on any mismatch.
2. Match the Supabase project name and reference in the dashboard address with the intended isolated project. Check the GitHub repository and site address separately. Announce downtime, have testers sign out, close tabs and stop scheduled jobs. Then close every write path and prove it, following [MAINTENANCE step 1](MAINTENANCE.md#1-close-every-way-to-write). If other clients could still write, use a separate verified restored copy with no traffic.
3. Save the baseline, export, encrypt and complete a tested local restore as in [MAINTENANCE step 2](MAINTENANCE.md#2-baseline-export-and-restore-test). The Founder accepted this in place of a provider backup for JAwL-Test with synthetic data only. For any other project confirm a recoverable provider backup after writes stopped and follow [backup verification](BACKUP.md), or stop. Keep the previous frontend and function versions. Never restore over the source.

## One database update

In the verified project's SQL Editor open a new query for each file below. Open the file in Notepad, copy **all** text, paste, clear any selection, then Run. Never run just highlighted lines. Do not use the numbered files.

1. Run `ops/status.sql`. At 5 or 6 follow the preflight instruction. At the candidate version skip the upgrade and check postflight. Stop for any other result.
2. Run `ops/preflight_0006.sql`. Expect success and last_recorded 5 or 6. Both require the verified founder fix. Run `ops/snapshot_0006.sql` and compare it with the baseline. Run `ops/reconcile.sql` and save the totals privately.
3. Run **UPGRADE_FROM_0006.sql** once. It checks the order and commits the whole database upgrade together. If the editor refuses the size, reports an error or loses connection, stop. Never split it, retry blindly or enter version numbers yourself. Open a fresh connection, check status and give the operator the last recorded number and redacted error.
4. Run `ops/status.sql`, then `ops/postflight.sql` and `ops/reconcile.sql`. Then run `ops/snapshot_0006.sql` and `ops/additions.sql`. Require the postflight instruction, no errors, unchanged totals and a snapshot identical to the baseline. Keep traffic closed on a mismatch.

## Settings to verify privately

| Where | What to check |
|---|---|
| Supabase Auth | TOTP enabled, JWT lifetime 900 seconds, public signup off, email confirmation on. Site URL and redirects match the exact Pages path. Keep untested email and Google options disabled. |
| Cloudflare and Auth CAPTCHA | Widget allows the Pages hostname. Turnstile secret configured in Auth and as TURNSTILE_SECRET in Edge. Test a challenge and a rejection. |
| Edge secrets | ALLOWED_ORIGIN is the site origin without path or trailing slash. Verify platform-provided SUPABASE_URL, SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS belong to this project. Never copy private values into GitHub or a browser. |
| Proxy | JAWL_PROXY_KEY only for a trusted proxy that strips caller headers. Otherwise leave unset and verify fallback throttling. |
| Storage | jawl-proof is private, JPEG only, 5 MiB maximum. Check signed-out direct download fails. |
| GitHub Actions variables | VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_TURNSTILE_SITE_KEY match the test target. Only public values. |

## Functions and site

Follow the order in [MAINTENANCE step 4](MAINTENANCE.md#4-reopen-in-this-order): register comes last, after the local client test. After explicit approval for the target, open PowerShell in the extracted folder. Replace REF with the verified project reference on each line. Stop at any error.

```powershell
npx supabase login
npx supabase functions deploy recover --project-ref REF --no-verify-jwt
npx supabase functions deploy photo --project-ref REF --no-verify-jwt
npx supabase functions deploy verify-proof --project-ref REF --no-verify-jwt
# Only after the Data API is on and the local client test passed
npx supabase functions deploy register --project-ref REF --no-verify-jwt
```

Deploy all four with the JWT check off; verify-proof checks the login itself. Confirm all four update times in Edge Functions. Verify CAPTCHA, denied requests and photo access per the [runbook](RELEASE_CANDIDATE.md). Only then consider a separately approved site release using the [Pages gate](RELEASE_CANDIDATE.md#pages-release-gate). Do not push to main to publish.

## Quick check with invented accounts

- Founder signs in with TOTP. A member sees no Founder controls. Publish and restore a Studio title. Refresh in a second browser and check both changes.
- Submit an action with a photo. Confirm the review shows the submitted answers. Approve once and check the exact wallet credit. Search for a synthetic recipient by part of their name, select the exact account, transfer a small amount and check both balances and receipts. A missing result or rate-limit message blocks the transfer until resolved.
- In a signed-out browser verify the Spiral hides private photos and shows only approved guest shares. Withdraw sharing and verify access stops.
- Submit a proposal, open voting and check the displayed weight. Vote, transfer points and verify that weight stays frozen. Check results after the deadline.
- Complete [all smoke cases](../SMOKE_TESTS.md) before reopening. Record the revision, date and redacted results. A failed check keeps the release on hold.

### Optional publication timer

Ask the administrator to follow the 0050 timer instructions in MIGRATIONS.md after the upgrade checks and separate approval. Confirm the timer works with a harmless test draft in isolation. Keep the timer off when restoring a backup. Review pending drafts and their dates before reactivating it. A delayed draft can publish when the timer resumes.
