> Historical independent findings against ea4f1b5. For current outcomes and test commands see README.md.

# Independent review: wallet, issuance, calculation, voting, governance (tip ea4f1b5)
Method: read migrations 0013, 0014, 0015, 0018 and seeds against SPEC §§31-35, 40-49; wrote tests/independent_review.sql and tests/independent_review_concurrency.sh (own temporary database, synthetic data). Result: 71 PASS, 4 XFAIL, 0 FAIL, including 10-50 parallel callers per race. Local PostgreSQL only; no hosted Supabase, UI, or Storage behaviour covered.
`sh tests/independent_review.sh` (STRICT=1 turns each XFAIL into a failure once Codex decides to fix it).

## Verified (tests)
- Math: spec examples (dryer 1.4 kWh = 5,040 JAwL; bus 10 km = 12 MJ; walking 10 km at 2 MJ/km); 1,000 J = 1 JAwL; cap; rate scaling; integer fields; negative savings, division by zero, unknown operator/variable, overflow, extra or text inputs all refused. Seeded coefficients match SPEC §31 exactly.
- Issuance: exact reward must be confirmed; override needs a reason; approve is idempotent; rejected stays rejected; Founder's own report earns 0; reward to a suspended member refused; racing approve/reject on one report gives one outcome and a matching ledger.
- Wallet: per-boundary savings, never one summed total; every balance equals its ledger history; 50 opposite transfers: no deadlock; 30 parallel spends of 10: exactly 10 succeed; 20 retries of one request: one debit; zero, negative, NaN, Infinity, 4-decimal, self, suspended and rejected-recipient transfers refused.
- Voting: quorum exactly 20% passes, 19.99% fails; exactly 50% support fails, just over passes; zero weight or no ballots never pass; snapshot ignores later transfers, later rewards and late members; policy change leaves an open vote untouched; no votes after deadline; no early close; second close refused; non-member cannot close; sqrt, equal and earned weights correct; equal/sqrt refused while registration admits members automatically; 10 simultaneous openings give one snapshot and one audit row.
- Founder independence: a large balance gives no founder power (cannot publish proposals or change rules); Founder without MFA cannot publish; Founder role adds no weight.

## Confirmed bugs / gaps (XFAIL in tests)
1. Ledger accepts NaN and Infinity amounts. A NaN reward makes a balance NaN, which passes `balance>=0`. Latent today (all current writers validate first) but nothing enforces it at the table. Fix: additive migration, CHECK on ledger.amount and balances.balance excluding NaN/Infinity (NOT VALID then VALIDATE).
2. A newly created community has no voting policy (seeded only for communities existing at migration time), so propose() fails. Latent until community creation exists. Fix: seed v1 when a community is created.
3. Issuance rounds half-up (`round(joules/rate,3)`), so a claim can mint up to 0.0005 JAwL more than the physical joules. SPEC §35 asks for configurable rounding. Recommend rounding down for issuance; owner/Codex decision.
4. Proposals: policy is bound at first draft save, not at opening. A draft created before a rule change opens under the old rule. SPEC §47 says changes apply to future proposals and open votes are frozen; decide whether "future" means created or opened.

## Missing requirements (not covered by TASKS or by a test)
- §43 correction entries: ledger type exists but no authorized function; a wrong reward cannot be corrected except by manual SQL. Decide how corrections affect "earned" weights.
- §31/§35/§40 abuse limits: only a per-report cap. No daily/weekly limits per member and action, no duplicate-claim warning, no duplicate-photo detection.
- §35 reward policy as its own versioned object (conversion, daily limits, rounding, multipliers); today the rate sits inside each action definition. ledger.policy_version stores the action version.
- §47 configurable proposal categories, eligibility rules and review requirements; categories are free text, eligibility is "every active member".
- §48 snapshot should record source weights and rule versions; vote_weights stores only the final weight.
- §45 lifecycle has no separate Published state: publishing opens voting immediately.
- Votes are closed only when someone calls close_vote; no scheduler. Results are stable (voting stops at the deadline) but the state, notices and implementation status lag. close_vote writes no audit row.
- No per-member limits on drafts or proposals (storage abuse).
- If a contributor is suspended after submitting, approval raises an error; the UI must steer the Founder to reject or reinstate.

## Not tested
UI, Storage/proof delivery, hosted Supabase, sybil resistance (design risk of equal/sqrt models, partly mitigated by the admission guard), multi-asset governance, clock skew.
