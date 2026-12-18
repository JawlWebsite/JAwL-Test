# Independent review and disposition

The three other files in this directory preserve Claude’s supplied proposals and findings at c1bc79d for context. They describe drafts, not operational instructions or authorizations. The current decisions and §26 take precedence.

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
