# Independent review and disposition

The first review files in this directory preserve Claude’s supplied proposals and findings at c1bc79d for context. They describe drafts, not operational instructions or authorizations. The current decisions and §26 take precedence.

## Privilege comparison

The archive’s runner had a single insertion after preservation.sql. We kept the newer runner and added the probe there. Before 0023 the 89 table and function entries matched the supplied baseline byte for byte under synthetic broad grants. The private validators introduced or renamed in 0020–0022 added no API grants. Templates use unchanged RPCs.

We expanded the snapshot to identity sequences. Here is every difference from the supplied reference during reconciliation.

| Object | Roles and permissions newly observed | Decision |
|---|---|---|
| audit_log_id_seq | anon, authenticated and service_role each had SELECT, USAGE and UPDATE | 0023 removes all three grants per role. The trusted writer allocates IDs. |
| ledger_id_seq | anon, authenticated and service_role each had SELECT, USAGE and UPDATE | 0023 removes all three grants per role. The trusted writer allocates IDs. |
| registration_backlog(uuid) | authenticated EXECUTE | Accepted in 0023. need_founder checks active membership, founder role, current session and MFA before returning two community counts. |

The six sequence entries were found by expanding coverage of broad defaults locally. There is no evidence here of equivalent grants on a hosted project. No sequence access remains in the expected snapshot. Its only added line is registration_backlog. Existing service_role access to legacy tables and triggers remains privileged and needs separate hosted inventory. Keep that credential server-side. The snapshot excludes managed schema objects and cannot establish hosted access by itself.

The original close_vote calls tally, which already rejected nonmembers before changing state. 0023 checks active membership before locking a proposal or disclosing timing. The rules for deadline, weight, notifications and results are unchanged. Tests include another community’s founder, a missing session, suspension and active closure. Direct reads now require a real protected synthetic row for every probed relation, including private proposals and safety requests. Registration checks verify the exact missing and revoked session error.

## Scope of recovery work

The founder can see counts older than an hour and the subset older than 30 days, with no addresses, login identifiers or deletion action. A user can still resume. The proposed cleanup is incompatible with the current preservation requirement. Do not implement deletion from these drafts.

Founder-assisted recovery is optional. The draft's founder-visible bearer token conflicts with §26. A revised design needs an approved reliable proof standard and a separate verified delivery mechanism controlled by the member. The founder may authorize a verified request but must never receive its reset credential. Keep the existing recovery codes and protected owner recovery path. Do not move balances, merge identities or recover accounts on username knowledge alone.

0024 adds an owner-only evaluator wrapper. The earlier evaluator stays private under its new name. The Spiral signature and permissions are unchanged. The 90-entry comparison passed with no differences.

0025 introduces a private action guide validator around the prior private evaluator. No new callable API or permission changes were detected.

## Second package · ea4f1b5

The [historical review](review-wallet-governance.md) repeats the first privilege suite and proposals. Retained the stronger current runners and baseline. Compared all entries again. All 89 supplied grants match. The only extra entry is authenticated EXECUTE on registration_backlog(uuid) from 0023. It calls need_founder for the selected community before returning aggregate counts. No new table, sequence or helper access in 0026.

Adapted the three independent_review files for tests/verify.sh. SQL errors and missing race outcomes now fail the run. NaN, both infinities and new-community proposals have required assertions. Existing action versions retain their nearest-thousandth calculation and 0028 adds optional rounding down on new versions. §47 currently treats creation of a draft as creation of the proposal. Leave draft and vote snapshots intact. No changes to historical issuance, balances or votes.

Track correction effects on earned weight under C2-extension, duplicate claims, photo checks, daily and weekly limits and suspended contributor guidance under C1-extension. B2-extension covers versioned reward policies. E1-extension covers policy timing, publication, draft quotas, source weights, closure audit and scheduling. No draft recovery or cleanup procedure is authorized.

## Consolidated specification audit

Read the [audit reconciliation](../../TASKS.md#audit-reconciliation) before the historical notes. The current 90-entry grant list is unchanged through 0030. The confirmation trigger and internal formula validators in 0029 and 0030 have no client EXECUTE grants. Continue to inspect deployed grants separately.

0031 adds private bind_coefficients and unit_action_quote helpers. No new API grants.

0032 adds private sourced_action_quote and check_reward_window functions. No new client privileges.

0033 adds exactly one grant, authenticated EXECUTE on report_matches(c uuid, ids uuid[]). need_founder(c) enforces active Founder membership and MFA. It returns counts keyed by requested pending report IDs within that community. No new table, sequence, anonymous or service grants.

0034 adds only authenticated EXECUTE on correct_reward(uuid,numeric,numeric,text) and reward_history(uuid,bigint). Both are Founder MFA gated and scoped to a single community. The correction binds to the original Energy credit and cannot select a recipient or increase supply. net_earned is internal. Existing wallet and voting grants are unchanged.

0035 retains the same RPC grants. The proposals_member read policy now includes published proposals for active members of that community. No anonymous visibility or voting before opening.

### OD2 · 0037 reviewed differences

Exactly six additions in tests/expected_privileges.txt after the four-entry isolated trial. Authenticated callers can read active-community discovery policy versions and their own active or MFA-Founder-scoped originals under RLS. The third SELECT, discovery_withdrawals, is scoped to those visible originals. set_discovery_policy requires Founder MFA and an expected version. submit_discovery requires active membership, opt-in and ownership of the upload and accepts optional details. withdraw_discovery checks the actual contributor with a live session. The registry and trigger are private. The Storage select policy uses discovery RLS. No new grant goes to guests or service_role.

0038 adds authenticated SELECT on discovery_publications (RLS inherits access to the private original) and authenticated review_discovery_photo execution (live Founder MFA for the same community). discovery_shared is private. Existing visible_photo, spiral, photo_path and ask_review roles are unchanged. The service lookup excludes withdrawn and moderator-hidden discovery proofs.

0039 adds four authenticated capabilities. SELECT on assessment_policies is scoped to active membership. energy_assessments SELECT is limited to a contributor or MFA Founder via discovery RLS and active assessors viewing their own submissions on a visible photo. set_assessment_policy checks Founder MFA. submit_assessment checks current membership, photo access, policy and a serialized member quota. No new guest or service grants.

0040 adds five authenticated capabilities. SELECT on discovery_rewards requires active membership. SELECT on discovery_energy follows the original discovery owner or MFA Founder. Only the MFA Founder can use set_discovery_rewards, discovery_quote or decide_energy. The verified_energy view and assessment closing trigger are private. All prior grants remain unchanged.

0041 adds authenticated SELECT on discovery_promotions behind Founder MFA RLS and authenticated EXECUTE on promote_discovery with need_founder. No direct writes, anonymous access or service grants.

0043 grants authenticated SELECT on upload_limits under active membership RLS and EXECUTE on set_upload_limit with Founder MFA. Storage insert RLS invokes a private function with authenticated execute but no schema usage. No public counter access.

0044 grants authenticated proof_ticket to check the active caller’s own canonical object and service_role record_proof for the trusted Edge verifier. No user grants on private receipts or fingerprints. The claim trigger requires a matching object revision and one fingerprint per community.

0045 adds authenticated SELECT on assessment_moderation for MFA staff, assessment_answers for existing viewers of the question and assessment_revisions for viewers of both endpoints. Authenticated EXECUTE on moderate_assessment requires Founder MFA, answer_assessment requires the active contributor, and revise_assessment requires the original active assessor with current participation and quota checks. The restrictive policy uses a private helper without schema usage. No direct writes or new service or guest grants.

0048 adds authenticated SELECT on catalog_rewards behind Founder MFA RLS and authenticated EXECUTE on preview_catalog_reward and save_catalog_reward. Both paths require need_founder. No direct member writes, anonymous or service grants. The check helper and both internal quote functions remain private.

0049 privilege review adds authenticated SELECT on currency_rates under Founder MFA RLS and EXECUTE on publish_currency with server-side Founder MFA. No client writes, anonymous access or helper grants.

0050 adds authenticated EXECUTE for schedule_config and cancel_config and SELECT on config_schedule. All three require Founder MFA. Direct writes and worker invocation remain unavailable to client roles.

0051 retains the existing authenticated-only EXECUTE grant on find_recipient(uuid,text), without changing its result columns. The replacement function checks active membership, caps the response and charges private per-account search windows. recipient_search_windows has RLS with no client table grants. The reviewed privilege snapshot has no difference; no anonymous or service grant was added.

0052 changes function settings only. The reviewed privilege snapshot has no difference. The supplied draft pinned public alone, which still let a temporary table hide public.ledger from guard_precision. Adding pg_temp last closes that. API roles cannot run SQL that creates temporary tables, so this was low severity hygiene. tests/search_path.sql now requires the same setting on every application function.

0053 and 0054 change two function bodies and the timing of one Auth trigger. The reviewed privilege snapshot has no difference.

0055 adds authenticated SELECT on community_rules under active membership RLS, and authenticated EXECUTE on 12 functions. set_rules, moderate_post and forum_queue require Founder MFA. The others check live active membership, and authorship where a post changes. forum_posts, forum_reports and forum_links have RLS and no client grants, so hidden text leaves only through forum_view. No anonymous or service grants. Helper functions stay private.

0056 adds authenticated SELECT on rule_areas, which holds setting definitions and no community data, and authenticated EXECUTE on 10 functions. decide_item and library_queue require Founder MFA. The others check live active membership, and authorship where an item changes. library_items, workshop_signups and topic_records have RLS and no client grants. No anonymous or service grants.

0057 adds authenticated EXECUTE on 11 functions. decide_object, decide_request and store_queue require Founder MFA. store_photo answers only whether the caller may see the object of a photo path, for the new Storage read policy. The others check live active membership, and authorship where a record changes. store_objects and store_requests have RLS and no client grants. No anonymous or service grants.

0058 adds authenticated EXECUTE on 3 functions. send_note requires Founder MFA. read_notes and note_events return rows only to the note's recipient, and read_notes also to the Founder with MFA. author_notes has RLS and no client grants. No anonymous or service grants.

0059 adds authenticated EXECUTE on read_recovery, approve_recovery (both Founder MFA) and has_recovery_codes (the caller only), and service_role EXECUTE on start_recovery and finish_recovery. recovery_requests has RLS and no client grants. No anonymous grants.

0060 adds authenticated EXECUTE on save_logo (Founder MFA) and anon and authenticated EXECUTE on read_logo, which returns only the picture in the published configuration, or any picture of the community to its Founder. Guests need it because the logo is shown before sign-in. logos has RLS and no direct grants.

0061 adds authenticated EXECUTE on set_trust and finish_report, both Founder MFA, and authenticated SELECT on trust_grants, where RLS returns a member's own rows and all rows of the community to its Founder with MFA. The functions that decide, issue and record are granted to nobody and run only from triggers and from these two.

0062 adds authenticated EXECUTE on credit_action only, Founder MFA.

0063 adds authenticated EXECUTE on evaluate_report, Founder MFA. 0064 adds it on name_photo, for the credited member only.

0066 adds authenticated EXECUTE on set_reward_rule only, Founder MFA.
