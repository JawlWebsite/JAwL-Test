# Security and operational boundaries

Only public Supabase URL, publishable key and Turnstile site key belong in VITE variables. Store service-role credentials, CAPTCHA secret, optional proxy key and OAuth secrets exclusively at their respective providers or server-side secret stores. Keep backups encrypted outside the repository. Never paste authentication headers, QR payloads, invitation codes or recovery secrets into logs or issue trackers.

Use a separate isolated project for rehearsals. Protect infrastructure accounts with MFA and enroll two TOTP factors for the founder. Inspect all default table/function grants and security-definer search paths there. Compare RLS access as guest, pending, rejected, suspended, active, founder without MFA and founder with MFA. Check mismatched community and revoked session denial over direct APIs. Test signed URL expiry and guest withdrawal. Existing Storage policies must never grant broad reads, updates or deletions.

## Edge Function access

From the source, not from hosted tests. CORS allows only ALLOWED_ORIGIN and responses are no-store, but CORS is not access control.

| Function | Gateway JWT | Why | Authorization inside | Limits |
|---|---|---|---|---|
| register | off | No account exists yet | Input checks, Turnstile bound to the site hostname, then a service-role user creation and register_username, where the database applies mode, invitation and approval | 5 per hour per address |
| recover | off | The caller cannot sign in | Turnstile, a single-use code checked in the database, then a service-role password change and session revocation | 5 per hour per address and 5 per hour per username |
| photo | off | Guests may see consented photos | visible_photo runs with the caller's own token before and after processing. Denials are an identical 404 | 240 per minute per member or proxied address, 600 per minute shared by all other guests, then 429. 5 MiB and 4 megapixels |
| verify-proof | on in the version deployed on 2026-12-26, off from the next one | Members only | Bearer header, proof_ticket for the owner's own upload, exact path, service-role record_proof | 12 unverified tickets per minute per member, plus the daily upload quota |

Addresses come only from a trusted proxy that holds JAWL_PROXY_KEY. Without one, all registrations share 60 per hour and all recoveries share another 60, so one person who keeps passing Turnstile can block everyone. That is acceptable for synthetic testing only. **Set up and verify a trusted proxy before inviting real members.** The photo limit is charged after visibility passes, so the token's account ID has already been verified by the database API, and a limited guest bucket never affects signed-in members. Anyone passing Turnstile can still use up one username's recovery attempts for an hour.

If register_username fails twice, the Auth user remains without a profile. The person can sign in and resume, and nothing is deleted automatically.

A gathering on one Wi-Fi shares one address. With a proxy only five people an hour could register there. Decide on that limit before an event.

## New Supabase keys

Supabase plans to retire the anon and service_role keys in early 2027, without an exact date. Its [guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys) keeps both kinds working side by side until the old ones are disabled in the dashboard.

State on 2026-12-29, read only. JAwL-Test: both kinds are active, the deployed functions read the old ones, and the test website sends the old anon key. JAwLive: the website in its repository already uses the publishable key, and the project has no functions, so nothing there needs to change for this.

`supabase/functions/_shared/keys.ts` prefers the publishable and secret keys and falls back to the old ones, so the functions work before and after the change. The website needs a new value in `VITE_SUPABASE_ANON_KEY`, not new code. All four functions passed `tests/acceptance.mjs` locally with each kind. Not deployed.

From the next deployment verify-proof runs with the platform's JWT check off, like the others. That check understands only the old keys and accepts a bare key without a person, so it is not what protects the function. The function asks the database, with the caller's own login, for a ticket that only the active owner of the photo receives. The acceptance run sends no login, an empty one, a publishable key, a forged token, a guest and another member, without the platform's check, and all are refused.

Order for a project, each step with the Founder's approval:

1. Check that Edge Functions, Secrets lists SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS. Deploy the four functions with the JWT check off. The website keeps working with the old key.
2. Put the publishable key (`sb_publishable_...`) in `VITE_SUPABASE_ANON_KEY`: in `.env.local` on the test computer, and in the GitHub variable before the site is published. A published site needs a new build.
3. Check sign-in, registration, recovery, sending a photo, and opening a photo as a member and as a guest.
4. Check in the API logs that no request still carries the old key, then disable the old keys in Settings, API Keys. This can wait until after the event and can be undone there. Do not revoke the JWT signing keys: that is another setting and signs people out.

Never do step 2 before step 1: the deployed photo function would pass the publishable key on as a login, and guests would not see photos.

## Photos and minors

A photo can show a home, a face, a route or a daily routine. The server re-encodes a photo before showing it, and members choose sharing, but the Founder sees the original. Minimum age, parental consent and the privacy-law review are undecided. Do not admit minors, or real members at all, before they are decided.

## Rotation and response

1. Identify the affected credential and scope. For any live change obtain explicit founder approval. Preserve relevant audit evidence without copying secrets.
2. Generate a replacement in the issuing provider. Update server-side consumers, verify denied and allowed paths and revoke the old credential. Use provider-specific rotation guidance for JWT signing keys and legacy Supabase keys because rotating them can invalidate sessions. Rotate proxy credentials on both trusted servers.
3. Revoke affected sessions and recovery codes as appropriate. Recheck login, authorization and external integrations. Record actor, time, incident and verification in a restricted incident record. Never record the values themselves.
4. A committed secret must be treated as compromised even after file removal. Coordinate any Git history remediation separately.

## Before admitting real users

Verify client-IP attribution, CAPTCHA origin, SMTP suppression for synthetic addresses, reserved identity triggers, MFA recovery, real callback behavior and service permissions. Resolve age and privacy requirements. Enforce upload volume limits, validate original image bytes and evidence authenticity, protect image processing capacity and review consent wording. Public access is limited to sanitized metrics and re-encoded eligible photographs. A visible photo can itself contain personal details. A reviewer must check it before release. A signed original can outlast withdrawal briefly. No private images belong in service-worker caches.

No hosted penetration, backup or production-readiness certification is implied. See TASKS.md and docs/TESTING.md for open work.
