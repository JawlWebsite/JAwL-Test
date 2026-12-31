# Safe incremental updates

Use the [candidate runbook](RELEASE_CANDIDATE.md) for the complete 0006 to 0068 order, gates and checks. The ops SQL files only read the selected database.

These are instructions for isolated rehearsal. Live Supabase, secrets, functions and site changes require explicit founder approval. Never reset an existing installation or remove accounts to make an upgrade pass.

1. Confirm the selected project, repository revision and server version. Compare filenames with `select version,applied_at from public.schema_migrations order by version`. Stop on unexplained gaps, divergent definitions or a newer database. Do not repeat 0001–0006 or founder bootstrap. For a fresh isolated installation follow SETUP.md.
2. Expect 1–5 after the original files or 1–6 if manually recorded as in JAwL-Test. Inspect `select pg_get_functiondef('public.guard_founder()'::regprocedure)` against the original 0006 and verify the founder_guard trigger is enabled. If the installation is at 0005, apply 0006 once first. 0007 checks the function body and trigger, then records both versions. A mismatch requires investigation.
3. Inventory existing settings. Version 0009 restricts supported fields. Review legacy values privately before upgrading. Keep historical versions intact. Migrate unsupported settings through a reviewed follow-up version. Record tested provider dependencies separately. New defaults belong in separate seeds that never replace published data.
4. Take an encrypted backup and rehearse restoration to a new isolated target per BACKUP.md. Run the repository suite. Compare schema grants, identity mappings, login and MFA behavior, membership statuses, balances against ledger entries, configuration and audit history in staging. Check photo access and votes when present.
5. In a maintenance window pause registration. Retire the pre-0007 register function before changing SQL. Its old error path deletes Auth accounts. From verified 0006 only, run the entire packaged UPGRADE_FROM_0006.sql once. Individual historical files bypass order guards. Then install the matched handlers while writes remain paused. 0007 changes registration signatures, 0008 adds code revocation and limits, 0009 introduces provider readiness. Publish the matching client in isolation and verify the schema sequence, owner permissions and smoke cases before reopening.
6. On failure keep writes paused. Stop at the first error. Check committed versions before retry. Prefer an additive forward fix. Configuration rollback publishes a new copy and does not roll back the database. Never reinstall the old registration handler. If restoration is required, validate a separate restored target, reconcile later writes and obtain founder approval before any live switch.

Local coverage uses PostgreSQL 17 with synthetic Supabase tables. tests/run.sh checks filename continuity and applies new migrations over a populated 0006 fixture as well as a clean installation. tests/upgrade.sql compares original fields and counts, then checks rollback. GnuPG adds an optional encrypted dump rehearsal. This cannot verify hosted Auth, Storage objects or real provider grants.

0010 adds guards on auth.users email changes and new profiles. Verify permission to install the trigger in a disposable Supabase project. Test username registration with server-issued app metadata, denial of public reserved addresses, email verification, password recovery and Google linking before enabling public signup. Ensure confirmation/reset mail hooks never deliver to the reserved domain. The project owner must use a profile-free real Auth identity for founder reassignment. Existing internal identifiers stay unchanged.

0020 extends the 0012 validator with optional public navigation and Spiral settings. Apply it before using the matching Studio. Existing versions remain untouched. Verify an old publication, publish a reordered layout and restore the previous version in isolation. The default tabs return for versions without navigation. Retain the new validator when rolling back configuration.

0021 adds bilingual information sections and new landing block types. Apply the validator and install the matching client in isolation before publishing new block types. Earlier clients expect every block to contain text and cannot render dividers safely. Verify existing versions without editing them and restore an earlier publication before testing an older client.

0022 permits additional appearance presets. Older publications without them continue to follow device settings with standard sans serif text and the palette accent. No settings are backfilled. In isolation check both display modes, older versions and reset before publishing.

0023 removes direct API access to ledger and audit identity sequences. Verify the owner can still issue rewards and record audit events. Compare each permission change with docs/proposals/README.md and verify the protected registration summary with separate MFA and member sessions.

0024 preserves numeric-only versions. Use a matched client before enabling actions with required questions. Never revert the gallery to the original 0016 projection once private answers exist. Verify the numeric projection, both profile relationships and snapshot approval in isolation.

0025 extends action validation with optional guidance and catalog settings. Existing definitions continue through the same evaluator. Use the matched editor to publish new guidance. Earlier submissions keep the evidence instructions from their pinned version.

0026 validates finite ledger and balance values and initializes the 0018 voting defaults only where a community has no policy. A validation error rolls the migration back. Preserve historical data and investigate before resuming.

0027 supports numeric defaults on newly saved action versions. Existing action versions and reports keep their original definitions.

0028 adds a private reward calculator and preserves the existing review_quote grant. The optional rounding setting travels with the action version. Legacy versions retain their original estimates.

0029 adds optional private photo confirmations, verified at insert by a trigger and excluded from calculations. No existing definition or submission is changed.

0030 validates one optional bilingual entry unit and its positive conversion factor per field. Formula quantities, old action versions and numeric reporting contracts remain unchanged. The label and factor are public metadata wherever a field is shared.

0031 adds optional plain-text references and up to twelve bilingual coefficients, each with value, unit and citation. A private bounded resolver replaces named leaves with numbers before the existing validator runs. Saved versions keep the original names and sources.

0032 validates optional per-action daily and weekly JAwL limits and serializes approval checks by member, action and community. Requires READ COMMITTED for limited approvals. A refusal aborts the whole decision. The count spans approved versions and uses reviewed_at in UTC.

0033 adds an index and a Founder-only aggregate for possible repeated measurements. Reports with different versions, contributors or quantities, or rejected matches, are excluded. A count is a review prompt only.

0034 adds one downward adjustment per report credit through an append-only ledger entry. An exact retry returns the original receipt. An inactive account or insufficient balance blocks the entire transaction. Gross issuance, physical measurements and earlier reports remain historical. The wallet and newly opened earned-weight votes use net earned points. Prior vote snapshots stay immutable. Corrections never reopen a daily or weekly allowance.

0035 widens the proposal state constraint and read policy for published proposals. No existing rows are reclassified. The authenticated Founder can still publish and open together from legacy clients. The new interface separates publication from the snapshot. Closing writes an audit event.
0036 keeps recovery code history (used codes are marked, never deleted), writes private notices for rotation, revocation, redemption and founder login replacement, bounds rotations to protect the table, and tightens the owner-only founder login replacement (reason required, unlinked non-internal identity, both sessions revoked). No existing rows change. Migration order is checked at the start.

0037 adds immutable discovery originals, versioned default-off submission settings, consent withdrawals and a private proof registry shared with catalog reports. It locks report writes during proof backfill. Check lock availability, proof inventory and sizes before upgrade. Every existing proof, photo key and event ID must map to one claim. Verify counts and postflight before resuming. The guarded 0006 upgrade includes this change. No seed, new Edge handler or separately runnable fixture is required.

0038 adds independent immutable discovery photo decisions and replaces the safety target foreign key with the validated proof registry key. Existing catalog reports, consent, safety history and aggregate accounting are preserved. Confirm member and guest visibility through both the Spiral and the photo Edge Function, including withdrawals and hidden photos. The existing handler already rechecks visibility after processing.

0039 adds versioned participation settings and immutable scientific estimates and requests. All participation starts off. The migration changes no existing photos, approvals or balances. Review the four authenticated privileges and confirm that changing policy cannot rewrite existing assessments.

0040 adds append-only discovery reward terms and energy outcomes. It does not infer any policy or issue retroactive credits. The private verified_energy view combines only approved catalog and discovery measurements for wallet, Spiral and dashboard. Postflight checks positive awards against the original contributor, policy and ledger. Existing catalog approvals retain their own limits.

0041 adds a private link from an approved discovery to catalog version one. No prior actions are linked or updated.

0042 extends existing reward_history and correct_reward to include approved discovery credits. No data backfill, new grants or changes to existing credits. Postflight reconciles correction records with original credits and audit receipts.

0043 adds per-account daily UTC counters starting at installation. The shared 50 upload default is configurable from 1 to 1000 by Founder MFA. Existing objects are unchanged. Keep jawl_proof_private outside PostgREST exposed schemas.

0044 requires private checked receipts before either submission. Existing proof history is unchanged and has no retrospective fingerprint. Maintain the write freeze through verify-proof and client upgrade. New submissions against historical content require manual duplicate review.

0045 adds append-only assessment moderation, revisions and question replies. Earlier assessments retain their existing audience until moderated. Existing approvals are unchanged.

0046 extends the two private arithmetic functions without changing their signatures or grants. No data migration or repricing. Existing formulas use the same binary operators. Keep old clients out of service before publishing comparison formulas.

0047 validates units in preview_action and save_action after normal validation. Applies to new drafts, publications and promotions only. The existing action_quote and estimate_action paths remain unchanged. A previously published definition may need unit corrections before creating another version. There is no backfill, reward recalculation or privilege expansion.

0048 adds a private policy library, MFA preview and save operations, plus catalog binding checks. No existing rows change. Update Studio before editing a policy-bound definition. Rehearse B48 before enabling this feature. Postflight rejects mismatched policy snapshots.

0049 seeds 1,000 J per JAwL and adds nullable version references without rewriting historical records. Before upgrading, record existing Discovery terms and pending counts. Keep writers paused through postflight and coordinated client replacement. Confirm the conversion preserved for older pending Discovery against the last available settings. Run B49 in isolation.

0050 adds Studio publication scheduling without enabling a timer. Ordinary publication stays available. After postflight and separate authorization, enable pg_cron in the intended writable installation and run supabase/optional/studio_timer.sql once as the migration owner. This optional script writes a named job and is excluded from automatic migrations. Check cron.job and cron.job_run_details for jawl-studio and successful minute runs. Test B50 before relying on it. Stop the job before maintenance and keep it off in restores until all pending entries have been reviewed. Overdue entries run at the next tick.

0051 adds private recipient-search counters and replaces the existing recipient lookup with bounded name or username matching. It stores no query text. No existing transfer, balance or ledger row changes. Test short and wildcard input, cross-community and inactive accounts, the five-result limit, 20 searches per minute, 100 per UTC day, direct table denial and transfer confirmation. Install the matching wallet client before reopening transfers. No Edge update is specific to 0051.

0052 pins search_path to pg_catalog, public, pg_temp on 27 functions from 0001–0006 and later that had no setting or only public. Function bodies are unchanged, so the founder guard fingerprint in preflight and postflight still matches. h(text) can no longer be inlined, which affects only invitation and recovery-code lookups. No rows, grants or signatures change.

0053 moves the reserved-name guard on auth.users from before each row to commit time, because Auth stores app metadata after it inserts the account. The rules are the same. A refused registration still leaves no account. 0054 makes `transfer` require the second factor when the caller is the Founder. Neither changes rows, grants or signatures.

JAwL-Test received 0053 and 0054 on 2026-12-27. Any other installation at 0052 must not use UPGRADE_FROM_0006.sql again. Run only 0053 and then 0054, each as its own file, then ops/postflight.sql. Each refuses to run out of order or twice. The snapshot_0006 and additions checks compare against 0006 before any use, so they no longer apply there.

0055 adds the member forum: community_rules, forum_posts, forum_reports and forum_links with their functions, and lets saved navigation hold an optional sixth tab. It changes no existing row. An installation at 0054 runs only 0055 and then ops/postflight.sql. Apply it before publishing a website that contains the Community tab: at 0054 the forum shows an error and Studio cannot save the navigation. An older website keeps working at 0055 until a six-tab layout is published. There is no down migration. To stop using the forum, close it in its settings.

0056 adds the knowledge library: rule_areas, library_items, workshop_signups and topic_records with their functions. valid_rules and current_rules now read the definitions in rule_areas, and saved forum rules are checked against them before the migration commits. It changes no existing row. An installation at 0055 runs only 0056 and then ops/postflight.sql. Apply it before publishing a website that contains the Knowledge library, because the forum settings on that website read rule_areas too.

JAwL-Test received 0055 to 0059 on 2026-12-27, 0060 on 2026-12-28, and 0061 to 0066 on 2026-12-29.

0057 adds the reuse store: one row in rule_areas, store_objects, store_requests, their functions and a read policy on the private photo bucket. discuss_record and topic_source now find the record of any area through area_record. It changes no existing row. An installation at 0056 runs only 0057 and then ops/postflight.sql. Apply it before publishing a website that contains the reuse store.

0058 adds the Founder's note to an author: author_notes and its functions. It changes no existing row or function. An installation at 0057 runs only 0058 and then ops/postflight.sql. A website that contains the notes shows an error in that box until 0058 is applied; the rest of the page works.

0059 adds recovery_requests, five granted functions and one private helper. It changes no existing row or function. An installation at 0058 runs only 0059 and then ops/postflight.sql, then receives the new recover function, then the website. The new recover function still accepts recovery codes before 0059. Without 0059 the website shows no reminder and assisted recovery reports an error.

0060 adds the logos table, save_logo and read_logo, and replaces valid_settings and check_settings. It changes no existing row, and configurations valid before it stay valid. An installation at 0059 runs only 0060 and then ops/postflight.sql, then receives the new release: the new Studio choices are refused by an older schema. Applying it needs the Founder's approval. The website without 0060 works as before until one of the new choices is saved.

0061 adds trust_grants, set_trust and finish_report, two columns on reports (trust_version, awaiting) and one on discovery_publications, whose reviewer may now be empty when a permission decided. It replaces check_reward_window, report_matches, withdraw_photo, my_wallet, founder_dashboard and the verified_energy view, and adds a trigger on memberships. No existing row changes and every permission starts off, so nothing is decided automatically until the Founder grants one. An installation at 0060 runs only 0061 and then ops/postflight.sql, then receives the new release: the new review queue reads a column that an older schema does not have. The previous website keeps working on 0061. To stop the feature without a schema change, remove the permissions in Founder Studio.

0062 adds credit_action and reports.recorded_by, lets reports.proof be empty for those rows only, and limits three triggers on reports to the rows they concern. It replaces notify_activity. No existing row changes. An installation at 0061 runs only 0062 and then ops/postflight.sql. The website before it does not know the new notice, so the website is updated at the same time.

0063 lets a report arrive without an estimate and adds evaluate_report. It replaces submit_report and similar_reports. 0064 adds reports.named and name_photo and replaces credit_action and spiral. Existing reports do not change. The new report form does not work on a project before 0063, so install both before the website is updated, then run ops/postflight.sql.

0065 lets the category, description and rationale of a proposal be empty, and replaces evaluate_report so that the Founder can correct the quantity of any pending report. It changes no existing row and no permission. An installation at 0064 runs only 0065 and then ops/postflight.sql, then receives the new website: before 0065 a proposal without an explanation is refused, and so is the correction. The previous website keeps working on 0065.

0066 adds two empty columns to currency_rates, set_reward_rule and the trigger report_daily, and replaces the functions that calculate a reward. It changes no existing row and no reward until the Founder publishes a rule. An installation at 0065 runs only 0066 and then ops/postflight.sql, then receives the new website: its Currency Policy does not open before 0066. The previous website keeps working on 0066.

0067 adds the table transfers, pay_pledge, cancel_pledge, remove_transfer_photo, review_transfer_photo, a trigger on ledger and a Storage read policy, and replaces transfer, my_wallet, spiral, visible_photo, photo_path and ask_review. It changes no existing row. Earlier transfers show no reason. Apply it right before publishing the new website: the previous website cannot transfer after it, and the new one cannot before it. No Edge Function changes.

0068 adds ledger_parts, its trigger on ledger and transfer_sources, and replaces my_wallet. It reads the existing ledger once and fills the parts, without changing a ledger row or a balance. It holds the ledger for that moment. The website works before and after it, in any order.

To add a setting later, update the fields and defaults of its area in a new migration, then use it in the function that acts on it. The Founder's form, the members' list and the server check follow by themselves. Give a new field "optional", or add it to saved versions, because a saved version must stay valid.
