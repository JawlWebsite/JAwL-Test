# JAwL-Test structure before the upgrade

`schema.sql` holds the structure of the `public` schema at migration 0006, saved on 2026-12-25: tables, constraints, indexes, functions, triggers, row security policies and permissions.

**This is not a backup.** It has no rows, accounts, settings or files, so it cannot bring data back. If the upgrade goes wrong, this file can rebuild only an empty project.

## How it was made

It is not a direct dump from the hosted project, because that needs the database password. Migrations 0001 to 0006, the hosted default permissions and the hosted `rls_auto_enable` function were applied to an empty local Supabase project, which was then exported. Catalog queries on the hosted project were compared with that copy, and again after restoring this file into another empty project:

- The structure digests of all 14 tables match.
- All function definitions, owners and permissions match, as do the default permissions of the `public` schema.
- Line endings differ: most hosted functions were stored with Windows line endings, and this file uses Unix ones.
- The project has no roles of its own, only the standard Supabase ones, so there is no roles file.

The upgrade bundle also passed on a project restored from this file, using synthetic accounts.

## Restore into an empty project

Run `ops/restore_prepare.sql` first, then `schema.sql`, in one transaction. Without the first file, Supabase's default permissions open the tables and functions to `anon` and `authenticated`.
