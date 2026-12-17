# JAwL test installation on Windows (isolated TEST only: invented names, no real people)
"PowerShell" = the Windows terminal. Do not reuse any earlier JAwL project, repository or key.

## 0. Prepare
1. Accounts: supabase.com, github.com, dash.cloudflare.com. Turn on two-factor login for each.
2. Install Node.js LTS from nodejs.org and Git from git-scm.com (default options).
3. Unzip jawl.zip to C:\jawl-test. Open that folder in File Explorer, right-click empty space, "Open in Terminal".
CHECK in PowerShell: `node -v` (22 or higher), `git --version`, `dir` (shows SETUP.md). If npm is blocked by "running scripts is disabled", type `npm.cmd` and `npx.cmd` instead.

## 1. Supabase project
Supabase website > New project (name jawl-test). Save the database password in a password manager.
Collect in a private note:
- Project ref: the code in the dashboard address after /project/
- Project URL: https://REF.supabase.co
- Public key: Project Settings > API Keys > publishable (or legacy "anon"). NEVER copy the secret/service_role key.
CHECK: project status is healthy.

## 2. Database
Dashboard > SQL Editor > New query. Open C:\jawl-test\supabase\migrations\0001_core.sql in Notepad, copy all, paste, Run. Repeat for 0002, 0003, 0004, 0005, in order, once each. Stop at any error.
CHECK (SQL Editor): `select version from schema_migrations order by 1;` shows 1 to 5.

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
    npx supabase secrets set TURNSTILE_SECRET=SECRETKEY ALLOWED_ORIGIN=https://YOURGITHUBNAME.github.io
    npx supabase functions deploy register recover --no-verify-jwt
ALLOWED_ORIGIN has no path and no final slash. CHECK: Dashboard > Edge Functions lists register and recover.

## 7. Publish the site
GitHub repository > Settings > Secrets and variables > Actions > Variables > New: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (public key), VITE_TURNSTILE_SITE_KEY.
Settings > Pages > Source: GitHub Actions. Then in PowerShell:
    git init -b main
    git add .
    git status
CHECK: the list has no node_modules and no .env file (.env.example is fine).
    git commit -m "JAwL test"
    git remote add origin https://github.com/YOURGITHUBNAME/jawl-test.git
    git push -u origin main
(If commit asks who you are, run the two `git config` lines it prints.)
CHECK: Actions tab shows a green run (to repeat: Run workflow); the site opens in Hebrew.

## 8. Founder
Register `founder_test` on the site. Supabase > Authentication > Users: copy its User UID. SQL Editor:
    select bootstrap_founder('00000000-0000-0000-0000-000000000001','USER-UID');
CHECK: log in again, add the authenticator (phone app), see the management screen. Create recovery codes; store them offline.

## Optional: email and Google (do the smoke tests first)
Email: set up custom SMTP (Authentication > Emails), turn "Allow new users to sign up" ON, then tick email in the management screen.
Google: create a web OAuth client in console.cloud.google.com with the callback address shown on Supabase's Google provider page; paste client ID and secret there; turn sign-ups ON; enable "Manual linking" for account linking; tick google in the management screen.

## Founder recovery (project owner only)
Lost phone: SQL Editor `delete from auth.mfa_factors where user_id='USER-UID';` then log in and enrol again.
Lost account: register a new username (it stays pending), copy its UID, then first run `delete from memberships where profile_id=(select id from profiles where auth_user_id='NEW-UID'); delete from profiles where auth_user_id='NEW-UID';` and then `select recover_founder('00000000-0000-0000-0000-000000000001','NEW-UID','reason');`
After this, log in with the NEW username (registration must not be in closed mode while doing it).
