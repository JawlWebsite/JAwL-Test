> Historical audit through 225721a. Read the [current reconciliation](../../../TASKS.md#audit-reconciliation) before using these findings. Historical instructions and counts are superseded.

# Founder independence audit (SPEC §§8-11, 33-34, 37, final success criteria 7-11)
Base 4524b6a; re-checked at 225721a (0027 adds editable numeric defaults; versioned rounding claimed, unfinished).
Question: can the Founder run and evolve JAwL without source code, SQL, redeploys? Evidence: Studio code (src/configuration, src/energy, src/founder), migrations 0009-0025, tests, docs.
Legend: **YES** no-code today | **PARTLY** | **NO** needs code or SQL.

## A. SPEC §9 configuration list
| Item | Verdict | How / gap |
|---|---|---|
| App name, slogan | YES | Studio branding, bilingual |
| Logo | PARTLY | leaf-mark presets; no image upload (B1-extension) |
| Colours, themes, typography | PARTLY | presets for accent, mode, font, size; no free colours; no reset-to-default |
| Default language | YES | appearance setting; members cannot persist their own language/theme |
| Landing page, welcome, explanations, FAQ, rules, privacy info, login/registration instructions, footer | YES | bilingual blocks, drafts, history, restore; image/statistics/layout blocks missing; no announcements page |
| Navigation: names, icons, order, hide, default home, preview | YES | five tabs; hidden modules still enforced server-side |
| Action categories | YES | versioned, bilingual, ordered (0025) |
| Action definitions (names, description, instructions, photo guidance, icon, order, publish/deactivate) | YES | designer + 7 templates + 11 optional seeds |
| Reporting fields | PARTLY | numeric fields with range/integer and editable defaults (0027); private text/checklist/choice questions; no unit selector, dropdowns cannot feed formulas |
| **Measurement units** | **NO** | unit list is hard-coded in SQL (`count, km, min, h, kWh, W, J, bulb_h, device_h` in action_quote). A new unit needs a migration. SPEC §9/§33 require configurable units |
| Formulas and coefficients | YES | visual tree + preview; constants inside the formula (named coefficients open); no conditional operations |
| Reward rules | PARTLY | rate and cap per action, versioned; no daily limits, rounding mode, community-wide policy |
| Evidence requirements | PARTLY | photo always required, guidance text; no structured evidence rules, no per-action choices |
| Approval workflows | NO | single Founder approval only; no options to configure (spec: "within supported options") |
| Governance: model, duration, quorum, threshold, vote changes | YES | versioned, applies to future proposals |
| Governance: categories, eligibility, review requirements | NO | categories free text; eligibility fixed |
| Registration methods, modes, membership approval, invitations | YES | Studio incl. per-code expiry/uses/revoke/approval; provider switches guarded by readiness |
| Notification settings | NO | none |
| Privacy options | NO | no Studio settings; per-photo consent only |
| Spiral appearance | YES | layout, spacing, background, thumbnail size |
| Statistics visibility | NO | no setting |
| Future branch availability, assets | NO | registry exists in SQL only |
| External integration settings | NO | no Connect UI |
| Roles (appoint, revoke, criteria) | NO | community_roles stored, inactive by decision; no editor |

## B. Things that still need SQL, CLI, source or a developer
1. First setup and every upgrade: SQL files, Supabase CLI, GitHub push. RELEASE_CANDIDATE.md assumes psql services, GPG and operator/reviewer roles; there is no owner-level path (see release-review.md).
2. New measurement unit, new field kind, new formula operator, new evidence type: migration or code. (Correctly outside no-code per §11, but units are listed in §9 and should be data.)
3. Creating a branch, asset, community, role: SQL only.
4. Provider setup (SMTP, Google, Turnstile, proxy, MFA): Supabase/Cloudflare dashboards, unavoidable but documented only for the test environment.
5. Orphan cleanup, Founder recovery (owner SQL), correction of a wrong ledger entry (no function, manual SQL).
6. §11 requires documenting these boundaries for the Founder; only SPEC.md does.

## C. Founder-facing safety observations
- Studio publishes behind confirmation, validation, optimistic version conflicts and audit rows; rollback never touches activity data (tests: config, studio, navigation, preservation).
- Seed actions are drafts; nothing earns rewards until the Founder reviews and publishes (good).
- A single Founder is also a single point of failure for approvals; account recovery is owner-SQL only. Acceptable at pilot size, name it in the release notes.
- Review screen shows the formula as raw JSON (src/energy/Reports.tsx); a Founder cannot easily judge it. Use the designer's plain-language summary there.

## D. Prioritised gaps for no-code independence
1. **Configurable units and unit conversions as data** (versioned, bilingual labels, conversion factors to joules). Highest: it blocks creating many real actions.
2. Evidence settings per action (photo count/required text/guidance) and daily/weekly limits with duplicate-claim warning, so the Founder can control abuse without code.
3. Custom action submissions (§32) with Founder-reviewed calculation, then promotion to a definition.
4. Notification, privacy and statistics-visibility settings; announcements page.
5. Logo upload, free colour choice with automatic contrast checks, reset-to-default.
6. Governance categories and eligibility editor.
7. Role editor and branch/asset administration (inactive, but the Founder's stated future need).
8. A plain "what you can and cannot change without a developer" page (§11) inside Studio help.

## E. Final success criteria (SPEC end), current status
1 join without a Claude account: yes (owner live) | 2 username without email: yes (owner live) | 3 Founder controls membership and rewards: yes | 4 Spiral beautiful and functional: unverified by me (UI not viewed) | 5 transparent calculations: partly (raw JSON) | 6 weighted governance: yes | 7 Founder edits supported capabilities: partly (section A) | 8 routine changes without source edits: mostly | 9 config changes preserve data: yes (local) | 10 safe incremental migrations: yes locally, hosted open | 11 new actions without programming: partly (units) | 12 additional branches without rewriting core: design yes, tested with fixtures | 13 Deposit/donation/treasury later without redeemable Energy points: guarded | 14-15 external communities and autonomy: foundation only.
