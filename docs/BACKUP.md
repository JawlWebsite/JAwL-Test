# Backup verification and recovery

**Only a synthetic PostgreSQL restore has been rehearsed here.** Obtain authorization before accessing an operational project. Never reset, overwrite or clear the source. Use the provider’s supported backup and recovery methods for the selected project and plan. A default CLI database dump alone cannot establish recovery of managed Auth identities or Storage bytes.

## Encrypted copy with ops/backup.mjs

Reads database rows, logins with their authenticators, and photo bytes into one AES-256-GCM file. It needs Node and `npm install --no-save pg`, not Docker. The database is read in one read-only transaction. Photos are read just after it, so pause use of the site first.

1. In the dashboard download the SSL certificate (Database settings). Copy the Session pooler connection string from Connect and leave the placeholder `[YOUR-PASSWORD]` or `[YOUR-DATABASE-PASSWORD]` in it.
2. `node ops/backup.mjs save`. The database password, Secret key and passphrase are asked for without being shown. Never paste them in chat or on a command line.
3. `node ops/backup.mjs check FILE`. Keep the file outside the repository and the passphrase somewhere else. Without the passphrase the file cannot be opened.

`restore FILE` accepts only a new, empty project at the same migration, and never the source project. It restores rows without running triggers, so no reward is issued again, then uploads the photos and compares every row and photo.

Not in the file: Auth and API settings, Edge Functions and their secrets, Turnstile, and the site itself. Storage gives each photo a new version, and the private proof receipt is updated to match. Authenticator secrets are inside, so treat the file like a password.

Rehearsed on 2026-12-28 between two local Supabase stacks at 0060 with synthetic data: 13 logins, 37 reports, 12 ledger entries and 8 photos came back equal, and the Founder signed in with the same password and authenticator. On 2026-12-30 the Founder ran save and check against the JAwL project from Windows, and both reported OK. The file and its passphrase stay with the Founder. A hosted restore has not been tried. It may be refused permissions that the local stack gives.

## Before a change

1. Record the approved source, UTC recovery point, database and migration versions, release revision, operator and separate recovery target. Agree on the recovery window and acceptable data loss with the founder. Inventory custom roles, grants, RLS, triggers, functions, redirects, provider settings, SMTP, TOTP, Turnstile, proxy and Edge revisions.
2. Freeze writes for a consistent final capture. Save the private output of ops/reconcile.sql. Capture original identity-to-profile links, membership states, version history, ledger and balances per asset, reports, proof references, consent, vote snapshots, ballots and audit counts. Protect the record separately from this repository.
3. Verify a restorable provider database backup including managed Auth users and identities. Verify roles, application schemas, policies and data coverage. Include jawl_proof_private and jawl_assessment_private whenever present. Keep these schemas private and include their functions, receipts and claims. If supplemental logical exports are needed, validate CLI support for the exact source version and confirm managed-schema exclusions with the provider. Stop if any required data cannot be recovered.
4. Export every Storage bucket separately using approved access, including jawl-proof when present. Record original paths, sizes, content checksums and object IDs, versions and ownership metadata. Check links to reports. Snapshot settings and secret references in the authorized vault. Never put secret values or exported records into a release package.
5. Encrypt before off-site transfer using an approved recipient. Keep recovery keys separately under restricted access. Record signed or separately protected SHA-256 digests and sizes. Verify the off-site copies against that record. Configure scheduled backups, immutable retention where available and missed-job alerts before real use. No schedule has been established by this work.

## Restored permissions

A Supabase CLI export restored into a new project keeps all rows but silently grants public tables and functions to anon and authenticated, because the target's default privileges apply. Run `ops/restore_prepare.sql` in the empty target before schema.sql. Then run `tests/privileges.sql` (a read-only check, for schema 0052) and, for a 0006 source, compare `ops/snapshot_0006.sql`. Never expose a restored copy before both pass.

## Rehearsal and recovery

- Retrieve the off-site archive, verify the trusted checksums and prove decryption before the change. Restore into a separate, restricted project using a provider-supported path. Keep outbound mail, integrations and public access disabled. Restore identities and application data with original IDs, then private objects, policies, function versions and required configuration. Reconcile managed credentials and revocation state before enabling authentication.
- Verify row counts and protected history against the original capture. Run ops/reconcile.sql and, after an upgrade, ops/postflight.sql. Compare each object checksum and test authorized and denied reads. Test synthetic sign-in and MFA in the isolated rehearsal. Check grants, trigger definitions, per-asset totals, original proofs and consent withdrawals, votes and audits. Resolve every difference. Record elapsed recovery time and reviewer sign-off.
- During incident recovery preserve the source, identify later writes and reconcile them in order without duplicating issuance or resurrecting withdrawn consent. Never point users at the recovered project without specific founder approval. Record the new recovery point, repeat smoke checks and rotate affected credentials.

## Local evidence

With GnuPG available, tests/run.sh creates a disposable key, encrypts the fixture archive, decrypts and byte-compares it, then restores into another fresh local database. It compares counts and sorted row fingerprints for every synthetic public, auth, storage and private application table and rechecks totals. The fingerprints detect fixture changes. Operational archives require independently protected cryptographic checksums. Local Storage tables contain metadata only.

For a 0044 or newer source compare receipt and fingerprint claim counts to the protected source capture. Earlier proofs have no matching fingerprint by design. Preserve the original object IDs and versions. A dashboard upload of a byte-identical copy may generate a new identity. Stop on any mismatch and keep submissions closed until an authorized restore preserves the binding. Never remove the guards or reissue a reward to fix a restore.

Pause the jawl-studio timer before capture and keep scheduled jobs disabled during restore. Reconcile config_schedule against draft snapshots and review due dates before any authorized restart. A restored overdue schedule could otherwise publish on the first tick.
