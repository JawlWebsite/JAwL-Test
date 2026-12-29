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
| verify-proof | on | Members only | Gateway JWT plus a Bearer header, proof_ticket for the owner's own upload, exact path, service-role record_proof | 12 unverified tickets per minute per member, plus the daily upload quota |

Addresses come only from a trusted proxy that holds JAWL_PROXY_KEY. Without one, all registrations share 60 per hour and all recoveries share another 60, so one person who keeps passing Turnstile can block everyone. That is acceptable for synthetic testing only. **Set up and verify a trusted proxy before inviting real members.** The photo limit is charged after visibility passes, so the token's account ID has already been verified by the database API, and a limited guest bucket never affects signed-in members. Anyone passing Turnstile can still use up one username's recovery attempts for an hour.

If register_username fails twice, the Auth user remains without a profile. The person can sign in and resume, and nothing is deleted automatically.

A gathering on one Wi-Fi shares one address. With a proxy only five people an hour could register there. Decide on that limit before an event.

## New Supabase keys

Supabase plans to retire the anon and service_role keys in early 2027. `supabase/functions/_shared/keys.ts` prefers the publishable and secret keys and falls back to the old ones. All four functions passed `tests/acceptance.mjs` locally with each kind. Not deployed. Order for a project, each step with approval: deploy the four functions, put the publishable key in the site's `VITE_SUPABASE_ANON_KEY`, repeat the checks, and only then disable the old keys.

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
