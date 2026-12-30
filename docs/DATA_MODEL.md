# Data model at migration 0061

| Domain | Records and invariants |
|---|---|
| Identity | Auth users link to unique global profiles. A live session is required. Membership is scoped by community and profile. Historical applications may have unknown method, date or acceptance version. |
| Administration | One founder per community. The protected membership allows welcome acknowledgement. Founder-wide reads and mutations require MFA. community_roles holds the inactive Master definition. |
| Registration | invites and recovery_codes store hashes. rate_slots limits current counter cardinality. Historical rate_hits stays intact. provider_readiness is separate from user-editable switches. |
| Settings | config_versions is ordered per community. One published version at a time. Draft saves and restoration append versions. Optional public navigation stores presentation only. Authorization stays in the database and trusted services. audit_log records privileged decisions. |
| Energy | action_versions has a composite community, action and version key. reports pins that definition, original inputs, estimated and approved values, contributor, consent and decision. Only a decision can issue an approved report reward. Private answers are stored with report inputs. Dropdown indices refer to the pinned version and the gallery projects only numeric keys. |
| Storage | The private jawl-proof bucket keeps JPEG objects. The database holds a reference and independent randomized gallery key. Original storage bytes require a separate backup. |
| Wallet | Community branches issue assets. Each ledger event has a unique key. Triggers update per-asset balances transactionally. Ledger and audit mutation are blocked. A report credit uses its report ID. Transfers use sender and request ID. |
| Governance | voting_policies is versioned per community. proposals bind to a policy, then an eligible Energy asset at opening. vote_weights is immutable. ballots permits one current choice per eligible profile per proposal. |
| Safety | notifications is private to its recipient. safety_requests stores the reported issue, responsible community, requester and decision. Hiding an image preserves the original reward. |

Physical quantities and reward points have different meanings. Always group energy by accounting boundary. The starter policy is 1 JAwL per 1,000 approved J, with three decimal places. Founders configure per-definition rates and caps. Changing a definition never recalculates a previous approval.

Discovery uses an immutable original with optional details, a per-community settings version and an append-only withdrawal. A withdrawal overrides both original permissions forever for this photo. Always consult it before delivering a shared image. The unique proof_claims registry binds a Storage path, opaque photo key and event ID across catalog and discovery. From 0044, a matching private Storage object ID and version must have a verification receipt before submission. The first successful claim reserves the decoded image fingerprint within its community. Pre-0044 uploads and visual near-duplicates still require manual review. Original details contain no approved amount or issuance authority.

The independent photo and energy decisions reference the same discovery. Members see approved physical energy only after a determination. Multiple immutable energy_assessments may reference a shared photo. A question accepts one assessment_answers row from the contributor. Each estimate has at most one direct successor in assessment_revisions. The viewer must have access to both ends of a revision link. Each assessment_moderation decision adds a new version. Only an MFA Founder sees hidden content and the moderation log. Existing energy outcomes and ledger receipts survive subsequent moderation.

A discovery reward uses the original discovery ID and frozen discovery_rewards version. A linked correction reduces net earnings while preserving the original physical measurement and issuance. discovery_promotions stores a private link to an inactive first catalog version with a matching sample result. No promotion or assessment issues a reward.

0048 introduces a community catalog_rewards version stream. Each bound action version embeds the terms and rewardPolicy number. Legacy inline rates and approval windows stay valid. No backfill, change to discovery policies, issuance, multiplier, or vote-weight recomputation.

0049 adds append-only currency_rates per community. New reports and discoveries reference their immutable currency_version. Reports also include currencyRate and currencyVersion in the verified estimate. Null version identifies legacy submissions. Legacy catalog approvals use the original definition. For legacy pending Discovery, version 1 preserves the last available pre-upgrade conversion or defaults to 1,000 if none existed. Historical approved points remain authoritative.

0050 config_schedule references immutable saved Studio drafts. One pending entry per community can become cancelled, superseded, blocked or published. Execution rechecks the active Founder and provider readiness under the community lock. Publication copies the draft into a new published version. Audit entries link the schedule, version and actor without copying configuration contents.

0051 adds recipient_search_windows, private per-account search counters by community, minute and UTC day. They hold counts only, never the search text.

0055 adds community_rules, an append-only version stream per community and area. Version 0 means the built-in defaults. A version may cite the passed proposal it carries out. forum_posts holds topics and their replies. forum_reports keeps the text as it was when reported. forum_links gives each proposal at most one discussion. Removed and hidden posts keep their row and text, which only the author and the MFA Founder can still read.

0056 adds rule_areas, one row per community area with its settings and defaults as data. community_rules, the server check and both screens read it. library_items holds pages and workshops, workshop_signups one row per member and workshop, and topic_records links a record of any area to one discussion. Meeting details are returned only to registered members, the host and the MFA Founder.

0057 adds store_objects and store_requests. An object is offered, available, out, kept, declined, removed or retired. Each request is its own row and is never reused, so the rows are the history. At most one request per object is out or kept. The due date counts from the handover. The photo uses the private jawl-proof bucket, the same server check and proof_claims, so one picture cannot both enter the store and earn points. There is no price or payment.

0058 adds author_notes. Each row is one note from the Founder to the author of a forum topic or library item, named by area and record. Rows are never changed. The text is readable only by its recipient while an active member and by the Founder with MFA. audit_log records that a note was sent, not its text.

0059 adds recovery_requests: profile, login, request code, hash of the browser's key and the times of creation, expiry, approval and use. A request lasts 24 hours, and two hours after approval. Expired requests that were never approved are removed at the member's next request. Approval and use are in audit_log without the code or key.

0060 adds logos: community, PNG of at most 128 KB and 256 by 256 pixels, uploader and time. Rows cannot be changed or deleted, so an older configuration returns with its picture. No role reads the table directly. The points name (public.points), menu position (public.appearance.menu) and chosen picture (public.appearance.logo "own" with logoImage) are part of config_versions. The saved currency symbol stays JAwL.

0061 adds trust_grants: community, member, version, the list of permissions (approve, issue, photo), the Founder who set it and time. Rows are never changed, and the latest applies. reports.trust_version names the row behind an automatic approval, and reviewer is then empty. reports.awaiting lists what the Founder still decides about it: issue, photo or nothing. While issue waits, points is empty and the estimate keeps its place in the daily and weekly limits. discovery_publications.trust_version marks a photo that a permission published.

0062 adds reports.recorded_by, the Founder who recorded an action for the member. Only such a row may have no proof, and it can never be shared. The answer about asking the member is in audit_log under credit_action. The member's notice has the kind credited.

0063 lets reports.estimate be empty until the Founder enters the quantity. evaluated_by names who did, and audit_log keeps every entry. 0064 adds reports.named, false while the photo of a Founder credit waits for the member's agreement. 0065 lets proposals.category, description and rationale be empty, and lets evaluate_report correct a quantity until the decision. 0066 adds currency_rates.fixed and per_day, both empty for every earlier version. A report or discovery follows them through the currency_version it already keeps. The trigger report_daily counts the reports of a member in a UTC day when one is sent. 0067 adds transfers: the reason, photo and state of a transfer, and who paid it. Only a paid one has a ledger row, whose format is unchanged.
