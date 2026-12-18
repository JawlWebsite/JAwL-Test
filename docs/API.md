# Application API

The development client uses Supabase JS v2 over HTTPS. Supply the project's public key and the caller's session. JSON RPC requests go to `/rest/v1/rpc/<function>`. Use named arguments from the version-controlled SQL definitions. Supabase errors include code and message. Handle denial and stale state without assuming a write failed on timeout. Never grant browsers service credentials.

| Scope | Current entry points |
|---|---|
| Guest | read_config, spiral, visible_photo. The public gallery provides anonymous keys and aggregate totals only. |
| Public Edge | POST register and recover with Turnstile verification. Responses use a result code. POST photo accepts a random key and optional large flag. It verifies the caller twice and returns re-encoded JPEG bytes as application/octet-stream or 404. |
| Authenticated | live_login, me, complete_registration, join_community, mark_welcomed, new_recovery_codes, revoke_recovery_codes, ask_review and read_notice. Each has its own session, eligibility and role checks. |
| Active member | estimate_action, submit_report, reply_report, withdraw_photo, find_recipient, my_wallet, transfer, propose, vote, tally and close_vote. Transfer and submission clients must preserve request IDs across ambiguous outcomes. |
| Founder with MFA | set_membership, invitation management, incomplete_registrations, registration_backlog, validate_config, save_config_draft, publish_config, rollback_config, preview_action, save_action, review_quote, review_report, resolve_request, set_voting_policy, review_proposal, track_decision and founder_dashboard. |
| Trusted services | Username profile completion, rate checks, recovery-code consumption, session revocation and private object path lookup. Bootstrap and founder reassignment are project-owner operations only. |

The above is the internal pilot interface, coupled to the migration version. There is no public external ingestion endpoint. Version 1 integration contracts in src/integrations/contracts.ts describe proposed events and future durable delivery. See INTEGRATION_GUIDE.md before designing any independent API.

With 0024, definitions may contain up to eight questions with distinct q1–q8 keys, bilingual labels, kind and a required boolean. Dropdowns have two to eight bilingual options. Pass answers alongside the numeric inputs to preview_action, save_action, estimate_action and submit_report. Use a string up to 500 characters for text, a boolean for checkboxes and a zero-based index encoded as a string for dropdowns. Omit unused optional answers. Only numeric fields can be calculation variables. Never include private responses in action samples.

## Discovery read contract · OD1

The 0035 server still returns catalog items only. The discovery extension reserves an optional `assessment` field on the active-member Spiral item. Use `pending`, `rejected`, `undetermined` or `approved`. Omit joules and points or return null until explicit approval. Approved values are decimal strings, including a real zero. Keep the random photo key stable across all decisions. The client uses the newest item for each key. Never duplicate a photo to announce a decision. Legacy catalog items retain their original approved values without the new field. The anonymous projection remains key-only. Proposals, private descriptions and source materials need separate authorized access.

0037 exposes set_discovery_policy(c, expected, enabled, daily_limit) to the MFA Founder, with optimistic versions starting at expected 0. The limit is 1 to 1000 submissions per active contributor per UTC day. Without an enabled version, submissions are denied. submit_discovery(c, request_id, description, share_members, share_guests, details) derives contributor and proof path from the session and request. Only the first three arguments are required. The original private JPEG must be uploaded to jawl-proof at community UUID / request UUID.jpg. Reuse the same UUID and immutable payload on retry. Optional details accept title, quantity paired with unit, joules and explanation. These are unverified member claims. withdraw_discovery(event_id) records permanent withdrawal by the contributor. It cannot authorize a credit or publication.

0038 adds review_discovery_photo(event_id, approve, why). A live MFA Founder makes one reasoned decision. An exact replay is safe. Contributor withdrawal or a moderator hide overrides publication. Existing photo reports use the same opaque key. This endpoint cannot approve energy or issue credit.

0039 adds set_assessment_policy(c, expected, estimates, questions, notices, daily_limit) and submit_assessment(c, photo, request_id, kind, joules, evidence). The latter accepts estimate with nonnegative numeric joules and nonblank formula, measurements, assumptions and references plus optional comments, or question with null joules and question text only. The opaque photo key must belong to a visible discovery. Never evaluate these strings. Repeat the same request UUID only with the identical payload.
