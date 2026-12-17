# Architecture and implementation record
- Writes go only through security-definer database functions; clients get read access under RLS.
- Kept separate: assets/ledger (reward points); monetary entitlements (none; assets.redeemable is forced false, enabling needs a reviewed migration); environmental metrics (Phase C, each with an accounting boundary, never summed across boundaries); voting power (Phase E, snapshots).
- Config: immutable versions; rollback publishes a copy and touches no activity tables. Founder Studio includes validated drafts, basic previews and settings import/export.
- Communities: founder, assets, ledger and config are per community.
- Record: 0001 core tables; 0002 Phase A functions, RLS, tests.
- Limits: username login uses <username>@users.jawl.invalid, so linking a real email later needs a lookup step. Public Supabase sign-up must stay disabled. Founder MFA is checked as session level aal2.
- 0003: active branch/asset check, unrounded amounts, invitations, recovery codes, rate limits, public config, founder recovery.
- Edge Functions: register, recover (logic in handler.js, shared serve.ts). Secrets add TURNSTILE_SECRET.

## Module boundaries after 0011

- src/App.tsx owns locale, session and redirect handling. src/auth handles forms and PKCE callbacks. src/member owns membership and onboarding. It opens src/founder for the founder role. Database authorization checks stay authoritative.
- src/core/types.ts defines shared screen, membership, locale and settings interfaces. src/api.tsx owns the public browser client. Both client and register use the community constant in supabase/functions/_shared/community.js. No secret or privileged client belongs there.
- 0004–0006 add MFA, invitations, sessions and welcome. 0007–0010 add session-bound application completion, recovery controls, provider readiness and reserved aliases. A failed application can be resumed by authenticating. No orphan deletion job is intended. See SETUP.md for CAPTCHA and proxy constraints.
- 0011 adds descriptive branch and asset metadata, optional community-scoped configuration version and policy references. These labels do not grant capabilities. Asset identifiers, branch membership and ledger constraints remain authoritative. Master is inactive. Real policy editors and additional adapters remain roadmap work.

## Community workflows

- 0012 supplies the Studio lifecycle. src/configuration renders the same public content in the editor and on the guest page. Only supported settings leave the server.
- 0013–0015 connect src/energy and src/wallet to versioned actions, private evidence, transactional review, balance reads and active-member recipient lookup. Estimates and approval share action_quote. No arbitrary code evaluation occurs.
- 0016 connects src/spiral to a guest-safe feed and the photo Edge Function. Service credentials never enter the browser. 0017 supplies member notifications and review requests.
- 0018 supports src/governance with frozen voting policies, weights and choices. 0019 supplies founder-only operational reports. src/integrations defines contracts and validation for synthetic demonstrations only.
- Vite loads member and governance modules lazily. The service worker only caches static icons. All application activity requires network access.
