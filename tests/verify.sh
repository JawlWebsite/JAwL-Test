#!/bin/sh
# Local or CI verification. Requires the tools documented in docs/TESTING.md.
set -eu
cd "$(dirname "$0")/.."
npm ci
npm test
npm run build
npm run test:pwa
sh tests/run.sh
sh tests/discovery.sh
sh tests/migration_order.sh
sh tests/independent_review.sh
sh tests/privileges.sh
sh tests/reconciliation.sh
npm run test:browser
node --test demo/*.test.mjs
deno check --node-modules-dir=none --no-lock supabase/functions/register/index.ts supabase/functions/recover/index.ts supabase/functions/photo/index.ts supabase/functions/verify-proof/index.ts
deno test --node-modules-dir=none --no-lock tests/photo.test.ts
if [ -d .git ]; then git diff --check; fi
