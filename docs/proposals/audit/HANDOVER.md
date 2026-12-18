> Historical audit through 225721a. Read the [current reconciliation](../../../TASKS.md#audit-reconciliation) before using these findings. Historical instructions and counts are superseded.

# Claude audit handover (running record)
Branch (local only, no GitHub write access): claude/audit-3 on 4524b6a. Packages: claude-audit-N.zip.
## State recovered at start (2026-12-18)
- Workspace clean; no uncommitted work. Earlier patches: privilege/direct-access tests INTEGRATED by Codex (0a7f5d3). Independent wallet/governance tests (claude-review-2) NOT yet on the branch; they still apply (re-checked at the end).
- Tip 4524b6a: migrations to 0025; Codex active on G2 (release candidate) and B2.
- No migration numbers used or reserved by Claude. No live service touched.
## Assignment
Specification completeness audit (85 sections) + Founder independence + release candidate and deployment review. Output: spec-audit.md, founder-independence.md, release-review.md, tests where useful.
## Checkpoints
1. Recovery done; handover started.
2. spec-audit.md part 1 (sections 1-43) written. Tip tests re-run: npm test 14/14, build ok, run.sh 328 PASS, privileges unchanged, my independent review 71 PASS / 4 XFAIL.
3. spec-audit.md complete (85 rows; F26 P41 M4 U8 D6). founder-independence.md complete. Next: release-review.md (deployment procedure, data preservation, usability), then independent tests (units gap, upgrade smoke), final package.
4. release-review.md and tests/migration_order.sh done (found: no migration order guard; repeat safe). Independent wallet/governance tests re-included (still 71 PASS / 4 XFAIL on this tip).
5. Remaining: final package + patch (checked against newest tip).
6. Rebased onto 225721a (Codex integrated my wallet/governance tests as 0026 plus 0027 defaults while I audited). My independent review at that tip: 79 PASS, 0 FAIL, no XFAIL left. migration_order.sh still shows 2 XFAIL (R1). Audit docs adjusted for 0026/0027.
## Open for Codex (from this audit, nothing numbered by me)
R1 order guard before the first live upgrade; R2 owner-level upgrade track; R3 deploy.yml trigger; units as data (founder-independence D1); custom actions, profiles, Connect admin, OpenAPI/outbox, notification/privacy/statistics settings, §11 Founder-facing boundaries page, final report (§85).
## Not done / not verifiable by me
No UI viewing, no browser/Deno/PWA runs, no hosted checks, no package.py run. Classification F means local tests only.
