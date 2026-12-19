# Data model at migration 0045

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

Discovery uses an immutable original with optional details, a per-community settings version and an append-only withdrawal. A withdrawal overrides both original permissions forever for this photo. Always consult it before delivering a shared image. The unique proof_claims registry binds a Storage path, opaque photo key and event ID across catalog and discovery. Different uploads of the same bytes still require separate abuse review. Original details contain no approved amount or issuance authority.
