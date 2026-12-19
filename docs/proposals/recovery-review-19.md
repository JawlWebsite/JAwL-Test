# Assisted recovery checkpoint 1 · 2026-12-19

Review only. Preserve branch wip/claude-assisted-76b21b0 at 9e02a95. Its integration notes are draft suggestions. Do not deploy, cherry-pick or number it. 0036 already landed at 6c92484 and the client patch is identical to the attachment integrated at 82b2312.

The draft ran against an isolated export of 9bc6a41 through 0046. Six mocked handler tests and 39 SQL checks passed. Ten parallel attempts each resulted in one request row, one approval token and one redemption winner. The script can swallow failures and seeds requests before the race. Require explicit status checks and a race starting without a request before integration.

The fixture compared aggregate fingerprints of ledger, balances, memberships, profiles and reports with a synthetic credit. It does not establish preservation of populated reports, discovery records, ballots, Storage, linked identities or hosted Auth behavior. Repeat with populated fixtures and direct role checks. Preserve account IDs, history and balances. Orphan reporting stays aggregate only. No deletion or merger.

## Blockers

- Section 26 prohibits Founder access to reset secrets. The approval RPC returns a usable bearer token. Require independently verified member-controlled delivery and keep credentials out of the Founder UI, logs and free text. Neither knowing a username nor a self-reported channel proves ownership.
- Recheck current active membership, role across communities and identity binding under lock at redemption. Reject null approval flags explicitly. Invalidate outstanding requests on verifier or identity changes. A request currently captures an old phrase match but displays current channel details.
- Session revocation and code retirement precede the external password update. The audit currently implies success before the update. Separate authorization, consumption, confirmed success and uncertain outcomes. Test retries, Auth errors, session re-entry and failed revocation. Keep owner-only Founder recovery separate.
- Replace the loose migration guard with the exact predecessor check only after approval. Review pgcrypto placement, grants, CAPTCHA, quotas, bilingual UI, notice privacy and hosted smoke tests before activation.

Founder decisions remain open on acceptable independent proof, private delivery and notification channels, verifier cooling period, request expiry, credential lifetime and retention of notes. Seven days, fourteen days and four hours respectively are draft timing assumptions. No permission to remove orphans is implied.
