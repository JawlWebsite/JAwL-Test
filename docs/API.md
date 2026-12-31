# Application API

The development client uses Supabase JS v2 over HTTPS. Supply the project's public key and the caller's session. JSON RPC requests go to `/rest/v1/rpc/<function>`. Use named arguments from the version-controlled SQL definitions. Supabase errors include code and message. Handle denial and stale state without assuming a write failed on timeout. Never grant browsers service credentials.

| Scope | Current entry points |
|---|---|
| Guest | read_config, spiral, visible_photo. The public gallery provides anonymous keys and aggregate totals only. |
| Public Edge | POST register and recover with Turnstile verification. Responses use a result code. POST photo accepts a random key and optional large flag. It verifies the caller twice and returns re-encoded JPEG bytes as application/octet-stream, 404 for any denial or 429 when a visible photo exceeds the per-minute limit. |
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

0040 adds set_discovery_rewards(c, expected, rate, cap, rounding, daily, weekly). Use discovery_quote(event_id, energy, expected) with the current reward version before explicit confirmation. decide_energy(event_id, decision, why, sources, calculation, boundary, energy, expected, expected_points) accepts an array of distinct same-photo estimate IDs or an empty array for an independent determination. For approval include a final calculation with formula, measurements, assumptions and references. For rejected or undetermined outcomes pass null for calculation, boundary, energy, expected and expected_points. All three functions require the active MFA Founder. An identical replay returns the original amount. A conflicting decision fails.

Founder MFA promote_discovery(c, event_id, a, d, inputs) creates inactive version 1 at a fresh action UUID with references and a valid preview matching the approved physical joules and boundary. The server locks the decision and accepts only identical retries. The private discovery_promotions link stays separate from published versions. Publication requires a subsequent save_action.

From 0042 a reward_history item can identify either a catalog report or an approved discovery. Use report unchanged for correct_reward(report_id, expected_points, corrected_points, why). A discovery shows a generic bilingual title and its frozen reward policy version. No proof, description or calculation is returned. A correction only reduces financial units. Physical totals and original quotes stay unchanged.

0044 requires a successful authenticated POST to verify-proof with request_id after a private upload and before submit_report or submit_discovery. Only the owner can get a proof_ticket. Up to 12 uncached tickets per minute per account use the existing rate limiter. Only the Edge service records the object ID, revision and internal decoded-pixel fingerprint. Identical retries reuse the same receipt. The browser receives only a verified boolean. Claims serialize per community and fingerprint. This covers new receipts only, not historical images or perceptual similarity.

0045 adds three authenticated operations. Use answer_assessment(a, body) for a single permanent contributor reply. revise_assessment(a, request_id, joules, evidence) creates a same-author successor using the existing estimate checks. Retry with the same request ID and payload. moderate_assessment(a, expected, hide, why) requires Founder MFA and the latest moderation version, initially zero. Responses and revision links inherit assessment visibility. Reasons and moderation history are staff-only. PostgREST must resolve assessment_answers and both assessment_revisions foreign keys. Check these joins in OD10 before release.

0046 supports five-element expression arrays [comparison, left, right, trueResult, falseResult]. Valid comparisons are if_gt, if_gte and if_eq. Comparisons use exact PostgreSQL numeric values. All four child expressions are evaluated with the normal depth, coefficient and numeric bounds. A failing branch rejects the calculation regardless of the comparison. Existing three-element expressions retain their original meaning.

0048 adds Founder MFA preview_catalog_reward(c, terms, joules) returning exact point text and save_catalog_reward(c, expected, terms, joules, confirmed) returning the next version. The expected version is zero for the first entry. A policy contains exactly rate, cap, dailyCap, weeklyCap and rounding (nearest or down). Use numeric terms from 0.001 to 1e12, up to three decimals, cap ≤ dailyCap ≤ weeklyCap. Sample joules range from 0 to 1e18 with up to twelve decimals. Saving verifies the same quote and serializes competing writers.

To bind a version, include rewardPolicy as its integer version and copy all five terms into the action definition. Both preview_action and save_action check the community and terms. Omitting rewardPolicy retains individual action settings. Saving the independent policy never rewrites an action. Catalog ledger policy_version remains the action version. Resolve its rewardPolicy through the report's pinned action definition.

0049 adds authenticated publish_currency(c, expected, new_rate, confirmed) returning the new version. Founder MFA, current version, changed valid rate and true confirmation are mandatory. Read currency_rates with Founder MFA ordered by descending version. New estimates include currencyRate and currencyVersion. Submission pins the server version under a community lock. The legacy rate fields in action definitions, catalog terms and set_discovery_rewards remain required for payload compatibility only. Keep bound policy fields identical. They cannot override conversion. Use server quotes for all rewards.

0050 adds Founder MFA schedule_config(c, expected, due_at) returning the job UUID for the latest saved draft and cancel_config(c, job) for the matching pending job. Send an absolute UTC timestamp. Read config_schedule with Founder MFA. The owner timer calls publish_due_configs() once per minute. No client role can invoke the worker. Scheduled changes use the same settings validator as immediate publication.

## Forum · 0055

All calls need an active membership. The Founder also needs MFA. read_forum returns the rules, what the caller may do and up to 21 topics. read_topic returns up to 51 replies. In both, the extra row means there are more. submit_post repeats safely with the same post_id. Results are `visible` or `pending`. community_rules is readable by active members. The other forum tables are not readable directly.

## Knowledge library · 0056

All calls need an active membership. The Founder also needs MFA. read_library returns the rules, what the caller may do, up to 21 pages and, on the first page, up to 100 workshops. The extra page means there are more. Continue with the last row's `at` and `id`. save_item takes the expected revision, 0 for a new item. join_workshop returns `registered`, `waiting` or `cancelled`. discuss_record opens one forum topic for a record. rule_areas is readable by signed-in users.

## Reuse store · 0057

All calls need an active membership. The Founder also needs MFA. Upload the photo and call verify-proof with the new object's ID, then save_object with the same ID and expected 0. read_store returns the rules, what the caller may do, up to 21 objects and, on the first page, the caller's own. request_object takes a new request ID, `borrow` with days or `keep`, and returns `waiting`, `out` or `kept`. Only the Founder receives `history`, `holder` and store_queue.

## Author notes · 0058

send_note takes a new note ID, `forum` or `knowledge`, the topic or item, the text and optionally approve, which approves and sends in one transaction. It needs Founder MFA and refuses the Founder's own content. A repeated ID with the same text is saved once. read_notes returns the notes to the author and the Founder, and an empty list to anyone else. note_events returns the caller's own notes with the time of each notice.

## Assisted recovery · 0059

The recover function takes `step`. Without it the call uses a recovery code as before. `request` takes a username and a 64-digit hex key made in the browser and returns an 8-character request code, the same way for an unknown username. `finish` takes the key and a new password. It answers `recovery_waiting` for every request that is not approved, unknown or expired. Each step needs CAPTCHA.

read_recovery and approve_recovery take the request code and need Founder MFA. Approval needs a text saying how the member was identified. has_recovery_codes returns whether the caller has an unused code. start_recovery and finish_recovery are for the service role only.

## Transfer sources · 0068

- `my_wallet` adds `sources` to a transfer: `[{name:{he,en}, amount}]`, or `{discovery:true, amount}` for a discovery. Never the report, its photo or its contributor. The Spiral does not show them.
- `ledger_parts` splits every ledger row into parts with the credit each began with. The trigger ledger_record writes it. Oldest first by arrival; a correction takes back its own credit first. It decides nothing: balances and refusals stay with ledger_apply. No API role can read it.

## Transfers · 0067

- `transfer(c, a, recipient, amt, request_id, reason, with_photo, share, conditional)` needs a reason (up to 200 characters), a photo or both. The photo is uploaded as `request_id.jpg` and checked by verify-proof first, and is used once. A repeat with the same request ID and details returns the same receipt. The five-argument form no longer exists, so a website from before 0067 cannot transfer.
- With `conditional` and too small a balance it returns null and records an open transfer. Nothing moves in the ledger, so balances and vote weights do not change. A member has at most 3 open at once.
- After every credit the oldest open transfer of the member is paid, whole amounts only, then the next. If one cannot be paid it waits and the credit still arrives. The sender gets a `pledgePaid` notice.
- `pay_pledge(p)` pays now: the sender by the transfer ID, another member by the key of its photo in the Spiral. The recipient cannot. A payer sees no names. `cancel_pledge(p)` is for the sender while it is open.
- `share` offers the photo and the reason to the Spiral. `review_transfer_photo(p, approve)` needs Founder MFA and is audited; a photo the Founder shared is shown at once. `spiral` returns it to active members only, without names, with `transfer`, `reason`, `conditional`, `amount` while open, and `mine`.
- `remove_transfer_photo(p)` lets the sender hide the photo from everyone. The transfer and its reason stay in both wallets, the file stays in private Storage. Members can report the photo with `ask_review`.
- `my_wallet` adds `transfer`, `counterparty`, `reason`, `photo`, `spiral` and `paidFor` to the activity, and `promises`: open conditional transfers and those another member paid.
- Table `transfers`: the Founder with MFA reads it, nobody writes it directly. The original photo is readable by the sender, the recipient and the Founder with MFA.

## Fixed reward · 0066

- `set_reward_rule(c, expected, new_rate, new_fixed, new_per_day, confirmed)` — Founder MFA. Adds the next currency version. `new_fixed` (0.001 to 1,000,000, three decimals) is the reward for each approved report, or null to follow the energy and `new_rate`. `new_per_day` (1 to 1,000, or null) is the most reports a member may send in a UTC day, in all actions. Requires the current version, a change and confirmation. Audited.
- `publish_currency` stays for the previous website. It changes only the rate.
- Estimates under a fixed rule add `fixedReward`. `points` is that amount and `joules` is calculated as always. The cap per report does not apply. The daily and weekly limits of the action and all approvals do.
- `submit_report` answers `daily report limit` when the member reached the limit. Rejected reports and credits recorded by the Founder do not count.

## Simple forms · 0065

- `propose` accepts an empty category, description and rationale. The title stays required, and the longest lengths are unchanged.
- `evaluate_report(report_id, inputs)` now also corrects a pending report that already has a quantity. Not after the decision, and not for a credit the Founder recorded (`cannot evaluate`). What the member confirmed about the photo stays in the inputs. audit_log keeps the old and the new inputs and estimate. A correction pays nothing.
- `find_recipient` is unchanged: 3 to 40 characters, 20 searches a minute and 100 a day. The website now searches while the member types, after a short pause, and narrows a complete answer itself.

## Report without a quantity · 0063, credit photo · 0064

- `submit_report` with `inputs` null keeps the report without an estimate. It cannot be approved, also with corrected joules, and no automatic decision applies.
- `evaluate_report(report_id, inputs)` — Founder MFA. Enters the quantity and answers of a pending report that came without them, with the formula of its version and the rate of the day it was sent. Repeatable until the decision. Before 0065 a quantity sent by a member could not be corrected.
- `credit_action` with a photo publishes it to members in the Spiral at once, without a name. `name_photo(report_id)` — the credited member agrees to show the name. `withdraw_photo` removes the photo. Guests never see it.

## Founder credit · 0062

- `credit_action(c, p, a, v, inputs, description, request_id, asked, with_photo, expected_points)` — Founder MFA. Records a published action for the active member `p` and approves it in the same transaction. Returns the points. `asked` confirms that the member was asked what they would have done otherwise. With `with_photo`, the photo is first uploaded and verified under `request_id`, as for a report. Repeating a request pays once.
- Refusals: `ask the member first`, `no self-reward`, `not an active member of this community`, `similar report exists`, `nothing to credit`, `confirm exact reward`, `definition changed`, `private proof required`, `daily reward limit`, `weekly reward limit`, `invalid credit`.

## Trust permissions · 0061

- `set_trust(c, p, expected, allowed)` — Founder MFA. `allowed` is a subset of `approve`, `issue`, `photo`, and replaces the member's permissions. `expected` is the version that was read, 0 when there is none. Returns the new version. Only an active member who is not the Founder can receive permissions.
- `trust_grants` — read only. A member reads their own rows, the Founder all.
- `submit_report` and `submit_discovery` keep their form. A trigger decides inside the same transaction, and `reports.status` shows the result.
- `finish_report(report_id, part, accept, expected_points, reason)` — Founder MFA. Decides `issue` or `photo` when it is listed in `reports.awaiting`. Points need the exact amount, and declining needs a reason. Repeating the same decision changes nothing.

## Studio logo · 0060

- `save_logo(c, p, png)`: Founder with MFA. `p` is a new UUID chosen by the client and makes a retry harmless. `png` is Base64 of a PNG of at most 131,072 bytes and 256 by 256 pixels. 20 pictures a day. Errors: `invalid logo`, `daily logo limit`.
- `read_logo(c, p)`: anyone. Returns the Base64 PNG while the published configuration shows it, and always to the Founder. Otherwise null.
