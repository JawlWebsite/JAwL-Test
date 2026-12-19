# JAwL · Energy Spiral

JAwL is a Hebrew-first, bilingual environmental community application. This is a **development build**. It uses React, Vite, TypeScript, Supabase Auth, PostgreSQL, Storage and Edge Functions. No financial services or live partner connections are enabled.

## Release rehearsal

Read the [0048 candidate runbook](docs/RELEASE_CANDIDATE.md) before planning an upgrade from 0006. The [hosted test matrix](SMOKE_TESTS.md) and [backup verification](docs/BACKUP.md) remain required. The development branch and any attached ZIP are for controlled rehearsal.

## Start here

- Developers using Codex or Claude should read [AGENTS.md](AGENTS.md), [PROGRESS.md](PROGRESS.md), [TASKS.md](TASKS.md) and [CHANGELOG.md](CHANGELOG.md). Work on the shared development branch. The main branch triggers deployment.
- The [85-section specification](docs/SPEC.md) and [founder decisions](docs/DECISIONS.md) define scope. Outstanding work and verification are recorded in the roadmap.
- For an isolated installation follow [SETUP.md](SETUP.md). Copy .env.example to .env.local with public test values only. Use a separate Supabase project and CAPTCHA setup, never live credentials. After `npm ci`, run `npm run dev` for local UI development. Add the exact local origin to your test service settings and redirects. Without configured services the frontend cannot authenticate users or persist real data.
- No credentials are needed for [local regression tests](docs/TESTING.md). [Hosted checks](SMOKE_TESTS.md) still require an isolated environment. Do not deploy or modify live Supabase without explicit founder approval.

## Guides

[Founder administration](docs/ADMIN_GUIDE.md) · [Configuration](docs/CONFIGURATION_GUIDE.md) · [Security](docs/SECURITY.md) · [Architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) · [Migration safety](docs/MIGRATIONS.md) · [Backup](docs/BACKUP.md) · [API](docs/API.md) · [Integrations](docs/INTEGRATION_GUIDE.md) · [Future branches](docs/FUTURE_BRANCHES.md) · [Future development](docs/FUTURE_DEVELOPMENT.md)

The PWA manifest and service worker support installation on suitable HTTPS hosts. Only public app icons are cached. The platform requires connectivity. After verifying a clean development checkpoint, run `python3 ops/package.py ..` for a source archive, revision, SHA-256 inventory, ordered upgrade list and external checksum. This archive excludes local secrets, dependencies, builds and database contents. Extract into a new directory.
