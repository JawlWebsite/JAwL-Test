# Closing, upgrading and reopening JAwL-Test (0006 to the candidate)

For the isolated project with synthetic accounts only. Every hosted step needs the Founder's approval for that target. Rehearsed on 2026-12-23 against a local Supabase stack. Sections 1 and 3 were completed on JAwL-Test by 2026-12-25; section 2 was skipped by the Founder's choice and section 4 is still open. Steps marked **hosted check** depend on dashboard behavior that was not tested.

## 1. Close every way to write

Turning off registration is not enough: members can still use the API, and the old functions use the service key.

| Step | Action | Proof |
|---|---|---|
| 1 | Save the source of the deployed register and recover with `npx supabase functions download NAME --project-ref REF`. Then delete both with `functions delete`. The old register can delete accounts and must not run on the new schema. | A POST to each address returns 404. |
| 2 | Auth settings: turn off new user signups. | A signup request returns signup_disabled. |
| 3 | Integrations → Data API: turn off Enable Data API (**hosted check**). This closes REST and RPC for every key. | A read with the public key fails. |
| 4 | Revoke all sessions in the SQL Editor: `delete from auth.sessions;`. This is the one write before the upgrade. Until then a signed-in person can still change a password, even with the Data API off. | auth.sessions and auth.refresh_tokens are empty. |
| 5 | Confirm that no scheduled job or external client is configured, and that API and function logs show no successful write after step 4. | Logs reviewed. |

Someone who knows a synthetic password can still sign in to Auth. That creates a session and changes the snapshot below, so it cannot pass unnoticed. No Storage bucket exists at 0006.

Do not close registration by publishing settings in Studio. That creates a new settings version and changes the state being protected.

## 2. Baseline, export and restore test

1. Run `ops/snapshot_0006.sql` and save the full result (39 rows, the last is the total).
On Windows, `ops/backup_0006.ps1` performs steps 2 to 5 in one run, except signing in on the copy. Put it in one folder with ops/restore_prepare.sql, ops/snapshot_0006.sql and the saved baseline as baseline.txt (`section|item|entries|digest` lines). It needs Docker Desktop and Node.js. The manual steps follow.

2. Export, with Docker running:

```powershell
npx supabase db dump --db-url "CONNECTION" -f roles.sql --role-only
npx supabase db dump --db-url "CONNECTION" -f schema.sql
npx supabase db dump --db-url "CONNECTION" -f data.sql --use-copy --data-only
```

3. Restore into an empty local project (`npx supabase init`, `npx supabase start`), **with ops/restore_prepare.sql before schema.sql**:

```powershell
psql -X -v ON_ERROR_STOP=1 --single-transaction -d "LOCAL_CONNECTION" -f roles.sql -f ops/restore_prepare.sql -f schema.sql -c "set session_replication_role=replica" -f data.sql
```

Without restore_prepare.sql the rehearsal copy had every row, but anonymous visitors could call bootstrap_founder, transfer and use_recovery_code.

4. Run `ops/snapshot_0006.sql` on the copy. Sections 1, 3 and 4 and `auth.users ids` must match the baseline. Other section 2 digests may differ only if the local Auth version has different columns; their counts must still match, and the total then differs too. Sign in to one synthetic account on the copy.
5. Encrypt the three files with `gpg --symmetric --cipher-algo AES256`, record their SHA-256 and test decryption. Keep the passphrase elsewhere. Delete the plain files and remove the local copy.

**Backup exception.** The Founder accepted this encrypted export plus tested local restore in place of a provider backup on 2026-12-23, for JAwL-Test with synthetic data only. Project settings, secrets and functions are not in the export, so record them separately. Real community data still needs the complete [backup procedure](BACKUP.md).

## 3. Upgrade and compare

1. Run the snapshot again. It must equal the baseline.
2. Follow [One database update](OWNER_UPGRADE.md#one-database-update).
3. Run the snapshot a last time. **It must be identical to the baseline.** It covers every row and original definition of the 14 old tables, accounts, identities, MFA factors, sessions, the active Founder, published settings, account links, wallet balances and Storage objects.
4. Run `ops/additions.sql`. It accepts only the reviewed additions: new versions 7–52, 13 columns, 5 constraints and 7 triggers on old tables, the new tables with their two seeded rows per community, the private jawl-proof bucket, its four policies and the username guard in Auth.

Any difference is a stop. Keep everything closed.

## 4. Reopen in this order

Exact values and checks for JAwL-Test are in [REOPEN_JAWL_TEST](REOPEN_JAWL_TEST.md). **Do not deploy register until RC-I in TASKS.md is fixed.**

The client and all four functions use the Data API, so nothing can be tested while it is off. Registration opens when **register** is deployed. It creates accounts with the service key, so the Auth signup switch does not stop it (confirmed in the rehearsal).

1. Set the function secrets. For the local test set ALLOWED_ORIGIN to `http://localhost:5173` and allow localhost in the Turnstile widget. The CAPTCHA check compares the hostname with ALLOWED_ORIGIN.
2. Deploy photo, verify-proof and recover. **Not register.**
3. Turn the Data API on. Existing accounts can now write, also from the old public site if it is still published. Its function calls fail because of ALLOWED_ORIGIN.
4. Run the matching client locally with `npm run dev` against JAwL-Test. Sign in, check that a guest cannot read private tables, upload one synthetic proof as an active member, and check that a guest cannot download it.
5. Deploy register. Create one synthetic account and check that it is pending.
6. Complete the [smoke plan](../SMOKE_TESTS.md).
7. With a separately approved site release, set ALLOWED_ORIGIN to the site origin, remove localhost from the widget and repeat a CAPTCHA test.

Keep Auth signups off. Username registration does not need them, and turning them on would allow direct signups that skip the CAPTCHA and limits in register. On any failure turn the Data API off and delete register again. Before real members also set up the trusted proxy in [SECURITY](SECURITY.md#edge-function-access) and check whether leaked-password protection is available on the plan.
