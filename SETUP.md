# JAwL test installation on Windows (isolated TEST only: invented names, no real people)
"PowerShell" = the Windows terminal. Do not reuse any earlier JAwL project, repository or key.

## 0. Prepare
1. Accounts: supabase.com, github.com, dash.cloudflare.com. Turn on two-factor login for each.
2. Install Node.js LTS from nodejs.org and Git from git-scm.com (default options).
3. Verify the package checksum. Extract the folder containing SETUP.md into a new C:\jawl-test directory. Open that folder in File Explorer, right-click empty space, "Open in Terminal".
CHECK in PowerShell: `node -v` (22.12 or higher), `git --version`, `dir` (shows SETUP.md). If npm is blocked by "running scripts is disabled", type `npm.cmd` and `npx.cmd` instead.

## 1. Supabase project
Supabase website > New project (name jawl-test). Save the database password in a password manager.
Collect in a private note:
- Project ref: the code in the dashboard address after /project/
- Project URL: https://REF.supabase.co
- Public key: Project Settings > API Keys > publishable (or legacy "anon"). NEVER copy the secret/service_role key.
CHECK: project status is healthy.

## 2. Database
Dashboard > SQL Editor > New query. Open C:\jawl-test\supabase\migrations\0001_core.sql in Notepad, copy all, paste, Run. Repeat for 0002, 0003, 0004, 0005, 0006, 0007, 0008, 0009, 0010, 0011, 0012, 0013, 0014, 0015, 0016, 0017, 0018, 0019, 0020, 0021, 0022, 0023, 0024, 0025, 0026, 0027, 0028, in order, once each. Stop at any error.
CHECK (SQL Editor): `select version from schema_migrations order by 1;` shows 1 to 28. Migration 0007 verifies and records 0006. Also check that `select pg_get_functiondef('public.guard_founder()'::regprocedure);` mentions welcomed_at. Never infer the next filename from that table alone.

## 3. Turnstile (human check)
Cloudflare > Turnstile > Add widget. Hostnames: YOURGITHUBNAME.github.io. Copy Site key and Secret key.

## 4. GitHub address
github.com > New repository `jawl-test`, empty (no README). Site address will be https://YOURGITHUBNAME.github.io/jawl-test/
(Free GitHub Pages needs a public repository; the code contains no secrets.)

## 5. Authentication settings (Supabase > Authentication)
- Sign In / Providers: Email provider ON, "Confirm email" ON, "Allow new users to sign up" OFF.
- URL Configuration: Site URL and Redirect URL = the site address from step 4.
- Attack Protection: enable CAPTCHA, provider Turnstile, paste the Secret key.
- Multi-Factor: TOTP enabled. Sessions/JWT: access token expiry 900 seconds.
(Menu names may differ slightly.)

## 6. Server functions (PowerShell in C:\jawl-test)
    npx supabase login
    npx supabase link --project-ref REF
Set TURNSTILE_SECRET and ALLOWED_ORIGIN through the protected Edge secret settings. Verify the isolated project ref in each command. See docs/RELEASE_CANDIDATE.md for runtime variables, proxy checks and why these functions accept requests from signed-out users.

    npx supabase functions deploy register --project-ref REF --no-verify-jwt
    npx supabase functions deploy recover --project-ref REF --no-verify-jwt
    npx supabase functions deploy photo --project-ref REF --no-verify-jwt
ALLOWED_ORIGIN has no path and no final slash. CHECK: Dashboard > Edge Functions lists register, recover and photo.

## 7. Publish the site
GitHub repository > Settings > Secrets and variables > Actions > Variables > New: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (public key), VITE_TURNSTILE_SITE_KEY.
For this separate test repository only, set Pages source to GitHub Actions. Use a development branch for the first commit and push. The workflow supports manual deployment from Actions once present on the default branch. Review the selected repository and target before running it. Never dispatch the live workflow without explicit founder approval.
Follow the [Pages release gate](docs/RELEASE_CANDIDATE.md#pages-release-gate). Older main workflows can deploy automatically. The new workflow requires main and matching approved revision values.

## 8. Founder
Register `founder_test` on the site. Supabase > Authentication > Users: copy its User UID. SQL Editor:
    select bootstrap_founder('00000000-0000-0000-0000-000000000001','USER-UID');
CHECK: log in again, add the authenticator (phone app), see the management screen. Create recovery codes; store them offline.

## Optional: email and Google (do the smoke tests first)
Keep these OFF until the reserved internal address domain has been protected and tested. After testing provider setup in isolation, the project owner must record the verified email or google boolean in public.provider_readiness for this community. These are infrastructure readiness flags, with no secrets. Founder Studio then controls which configured methods are available. Existing logins remain separate from registration.
Email: set up custom SMTP (Authentication > Emails), turn "Allow new users to sign up" ON, then tick email in the management screen.
Google: create a web OAuth client in console.cloud.google.com with the callback address shown on Supabase's Google provider page; paste client ID and secret there; turn sign-ups ON; enable "Manual linking" for account linking; tick google in the management screen.

## Founder recovery (project owner only)
Lost phone: SQL Editor `delete from auth.mfa_factors where user_id='USER-UID';` then log in and enrol again.
Lost account: follow docs/DECISIONS.md. Use a new Auth identity with no JAwL profile, created by the project owner through Auth administration. Verify ownership and the target UUID first. Stop if the identity already has a profile. Never remove memberships or profiles. The owner-only recover_founder procedure reassigns the existing founder profile and invalidates old sessions and recovery codes. Verify the new login, MFA and unchanged history in isolation.

## Edge abuse controls
Turnstile must return the exact hostname of ALLOWED_ORIGIN. The direct Edge endpoint ignores forwarded IP headers. Without an authenticated gateway, CAPTCHA-passing requests share a fallback allowance of 60 per operation per hour. Recovery also has a five-attempt username limit. If using a trusted reverse proxy, generate a random server-only JAWL_PROXY_KEY of at least 32 bytes. The proxy must strip incoming X-Jawl-Proxy-Key and X-Jawl-Client-IP, supply its own key and verified client address and restrict direct gateway bypass before relying on per-IP limits. Never supply the key from the browser. Verified addresses have five attempts per operation per hour. Fixed counters may share a slot. Test abuse limits in isolation.

After MFA setup, add a second authenticator on another device. Test each in a fresh session before relying on either. Rotate recovery codes after suspected exposure or revoke the entire set. A failed final sign-out must be retried.

## Energy catalog in isolation

0014 requires Supabase Storage with storage.objects.owner_id, metadata and permission to create a fresh private jawl-proof bucket. Check that no existing policy grants broader access. Stop on a bucket name collision. Never make the bucket public. After installing the migrations, run supabase/seeds/energy.sql once to add 11 provisional draft definitions. Review and test each in the action designer before publishing. The seed skips existing versions. It does not issue rewards.

0016 adds randomized photo keys. The photo Edge Function uses the caller's authorization for consent checks before and after processing and a separate service client to retrieve originals. Verify denial after withdrawal, guest anonymity, restricted originals, processing limits and latency with synthetic photos in isolation. Set rate and resource limits on the public endpoint before launch. Do not expose the service key or cache personal images.

## Using the test application

Sign in as founder and follow docs/ADMIN_GUIDE.md. Invite a second synthetic member from a separate private window and run SMOKE_TESTS.md. For incremental updates follow docs/MIGRATIONS.md. Never repeat the fresh-install steps on an existing project.

To test installation, open the isolated HTTPS site in a compatible browser and use its Install app or Add to Home Screen command. Launch from the new icon. Verify the correct repository path, language, login and logout. The app needs a network connection. Automated checks cover the manifest, service worker scope and icon cache, not a physical device installation.
