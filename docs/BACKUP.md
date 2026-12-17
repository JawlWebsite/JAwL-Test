# Backup and restore (procedure, NOT yet rehearsed)
1. Database incl. accounts: `supabase db dump` for roles, schema and data (--data-only), with the auth schema dumped explicitly (-s auth); keep encrypted, off-site.
2. Photos: copy every Storage bucket separately; database dumps hold only file metadata.
3. Secrets and dashboard settings: record separately.
Restore into a NEW project: schema, data, buckets, secrets, settings. Then check user logins, row counts, balance = ledger sums, sample photos. Verify commands against current Supabase docs first.

Rehearsed: local dump/restore of the test database only (tests/run.sh). NOT rehearsed: real Supabase, auth schema, Storage. Required before real data.

Photos (once upload exists): copy each bucket with the Supabase Storage S3-compatible access, keep object paths, then compare object counts and sample checksums with the database records. No bucket exists yet, so not rehearsed.

## Local regression and operations checklist

With GnuPG installed, tests/run.sh encrypts an isolated PostgreSQL custom archive, decrypts and byte-compares it, then restores into another new database. Its disposable key is only for synthetic fixtures. Never use that key workflow for operational backups.

Before accepting real data, arrange an automated off-site schedule with the owner. Use a separate encryption recipient whose private key is stored offline, a restricted destination and an alert for missed jobs. Back up before every upgrade. Record the revision, migration versions, UTC time, file counts, checksums and restoration result. Rehearse recovery from the off-site copy into a separate authorized project. A local test does not establish off-site recovery. No schedule or remote destination has been configured here.
