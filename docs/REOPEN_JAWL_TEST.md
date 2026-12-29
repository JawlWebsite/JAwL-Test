# Reopening JAwL-Test: settings and controlled test

Order and rollback are in [MAINTENANCE section 4](MAINTENANCE.md#4-reopen-in-this-order). This page has the exact values. Project ref: `cfbbsgarvxuzknrlpyyv`. Never put a secret in chat, Git or a VITE variable.

## Settings before deployment (Founder)

| Where | Setting | Value |
|---|---|---|
| Supabase → JAwL-Test → Edge Functions → Secrets | `ALLOWED_ORIGIN` | `http://localhost:5173`, no final slash |
| Same page | `TURNSTILE_SECRET` | The Secret key of the JAwL widget in Cloudflare Turnstile |
| Cloudflare → Turnstile → JAwL widget → Hostnames | Add | `localhost`. Leave the existing hostname in place. |
| Supabase → Authentication → Attack Protection | CAPTCHA | On, provider Turnstile, the same Secret key |
| Supabase → Authentication → Sign In / Providers | Allow new users to sign up | Off |
| Supabase → Integrations → Data API | Enable Data API | Off until the controlled test |

Do not add `SUPABASE_URL`, `SUPABASE_ANON_KEY` or `SUPABASE_SERVICE_ROLE_KEY`; Supabase supplies them. Leave `JAWL_PROXY_KEY` unset. All of this is within the current plan.

## Deployment (done 2026-12-26)

photo and recover: JWT check off, because signed-out people use them. verify-proof: JWT check **on**. register was added on 2026-12-27, JWT check off. The next deployment turns it off on verify-proof too, see [New Supabase keys](SECURITY.md#new-supabase-keys).

## Checks with the Data API still off

| Request | Expected |
|---|---|
| OPTIONS to photo or recover | 200, allowed origin `http://localhost:5173` |
| POST a random key to photo | 404 |
| POST verify-proof without a session | 401 from the gateway |
| POST recover with incomplete input | 400 `invalid_input` |
| POST register with incomplete input | 400 `invalid_input` |

## Controlled test (passed 2026-12-27, results in PROGRESS.md)

1. Run the snapshot. It must still match the baseline.
2. In a checkout of dev/reconciliation, create `.env.local` with `VITE_SUPABASE_URL=https://cfbbsgarvxuzknrlpyyv.supabase.co`, the **legacy anon** key as `VITE_SUPABASE_ANON_KEY` and the Turnstile **Site** key as `VITE_TURNSTILE_SITE_KEY`. Use the legacy key because photo passes the caller's bearer value to the database API, which expects a JWT. That was the version deployed then. For the change to the publishable key see [New Supabase keys](SECURITY.md#new-supabase-keys).
3. Turn the Data API on, then run `npm ci` and `npm run dev` and open `http://localhost:5173`.
4. As a guest: the public page loads and private tables return nothing.
5. Sign in as the Founder with the authenticator, and check the existing members, settings and history.
6. As an active synthetic member: upload a proof, submit it, and check that a guest cannot open it.
7. Have the Founder approve the photo, then check that members see it and withdrawal hides it.
8. Use one recovery code of a synthetic member. The old password and the used code must stop working.
9. On any failure turn the Data API off.

Steps 5 to 8 change data, so the snapshot will no longer match afterwards. That is expected.

## Registration

Migrations 0053 and 0054 were applied on 2026-12-27, which removes the known defect. register was deployed the same day with the JWT check off. The Founder's registration test passed later that day. Keep "Allow new users to sign up" off: register creates accounts through the Auth admin API, and the setting blocks direct sign-up only.
