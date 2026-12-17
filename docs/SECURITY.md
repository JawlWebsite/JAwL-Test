# Security and operational boundaries

Only public Supabase URL, publishable key and Turnstile site key belong in VITE variables. Store service-role credentials, CAPTCHA secret, optional proxy key and OAuth secrets exclusively at their respective providers or server-side secret stores. Keep backups encrypted outside the repository. Never paste authentication headers, QR payloads, invitation codes or recovery secrets into logs or issue trackers.

Use a separate isolated project for rehearsals. Protect infrastructure accounts with MFA and enroll two TOTP factors for the founder. Inspect all default table/function grants and security-definer search paths there. Compare RLS access as guest, pending, rejected, suspended, active, founder without MFA and founder with MFA. Check mismatched community and revoked session denial over direct APIs. Test signed URL expiry and guest withdrawal. Existing Storage policies must never grant broad reads, updates or deletions.

## Rotation and response

1. Identify the affected credential and scope. For any live change obtain explicit founder approval. Preserve relevant audit evidence without copying secrets.
2. Generate a replacement in the issuing provider. Update server-side consumers, verify denied and allowed paths and revoke the old credential. Use provider-specific rotation guidance for JWT signing keys and legacy Supabase keys because rotating them can invalidate sessions. Rotate proxy credentials on both trusted servers.
3. Revoke affected sessions and recovery codes as appropriate. Recheck login, authorization and external integrations. Record actor, time, incident and verification in a restricted incident record. Never record the values themselves.
4. A committed secret must be treated as compromised even after file removal. Coordinate any Git history remediation separately.

## Before admitting real users

Verify client-IP attribution, CAPTCHA origin, SMTP suppression for synthetic addresses, reserved identity triggers, MFA recovery, real callback behavior and service permissions. Resolve age and privacy requirements. Enforce upload volume limits, validate original image bytes and evidence authenticity, protect image processing capacity and review consent wording. Public access is limited to sanitized metrics and re-encoded eligible photographs. A visible photo can itself contain personal details. A reviewer must check it before release. A signed original can outlast withdrawal briefly. No private images belong in service-worker caches.

No hosted penetration, backup or production-readiness certification is implied. See TASKS.md and docs/TESTING.md for open work.
