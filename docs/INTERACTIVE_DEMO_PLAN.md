# Interactive local JAwL demo

Plan against checkpoint `aab14c9`. Open the existing JAwL interface in a regular browser and explore a shared synthetic community at your own pace.

## Reuse and minimum changes

The browser tests already provide request and response examples for Founder Studio, language and appearance, photo reporting, Discovery, assessments, reward approval, wallet retries and voting. Their handlers live inside individual tests and often return fixed quotes or scripted responses. Adapt the useful payloads into a shared, stateful demo backend. Use the Playwright configuration as a reference for loopback settings and synthetic credentials. [Browser fixtures](../tests/browser/auth.spec.ts) · [Playwright configuration](../playwright.config.ts)

| Reuse the real UI | Provide locally |
|---|---|
| App navigation, auth and welcome screens, RTL/LTR and preferences | Demo-only Guest, Member and Founder switch. Mock session, identity, membership and Founder MFA responses. Add a second synthetic member for peer assessments and transfers. Keep the selected identity across reloads. |
| Energy Spiral, gallery and photo detail | Seed several bundled synthetic JPEGs with bilingual descriptions, visible points and pending assessments. Return role- and consent-filtered projections from the same records. Serve photo bytes locally. |
| Catalog reporting, Open Discovery, proof viewer, assessments and Founder queues | Mock private uploads, proof receipts, report and Discovery submission, assessment revisions and replies, separate photo and energy decisions, and withdrawal. Derive estimates from a small supported set of seeded formulas. Update the original Spiral photo after approval. |
| Wallet, transfers and governance | Seed balances and a proposal. Compute wallet activity from one demo ledger. Validate available funds and recipient, apply transfers and awards once, freeze weights when voting opens and persist votes. |
| Founder Studio, action designer and policy screens | Support configuration reads, previews, draft saves, publication and restore using versioned snapshots. Make published settings visible to other roles. Support editing and quoting the seeded action types and pin currency rates at submission. Add schedule and cancellation once immediate publishing works. |

## Implementation order

1. **Start locally.** Add a dedicated Vite demo command with a loopback server and same-origin mock Supabase endpoints. Reuse the existing Supabase client and its Auth, REST, RPC, Storage and Edge request shapes. Use demo-only boot code for the role switch and a local Turnstile stub. Block external connections in demo mode, including hosted Auth, and reject unhandled API routes locally. Keep all demo hooks out of the regular build.
2. **Seed and persist.** Use a versioned JSON store in a dedicated, ignored local directory, with separate files for demo uploads. Serialize changes and replace the state file atomically. Seed the catalog, profiles, wallet, proposal and photographs together. Add a demo-only **Reset demo** button with confirmation that restores the seed, clears demo uploads and session preferences, and returns to Guest.
3. **Connect the workflows.** Start with browsing and role changes in Hebrew and English. Complete a catalog report through Founder approval, then the Discovery loop with a peer assessment. Link both paths to the same wallet and Spiral state. Complete transfers and voting, then wire Studio changes through to the member and guest screens.
4. **Verify in a regular browser.** Switch between all roles, check both directions, upload a local image, approve it, transfer the reward and vote. Publish a Studio edit and observe it as Guest. Reload to confirm persistence, reset to confirm the original seed, and inspect the network log for loopback-only requests. These checks exercise the demo flow. Hosted authorization and accounting verification remain separate. [Pilot readiness](PILOT_READINESS.md)

## Proposed Windows startup

Once implemented, install Node.js LTS, open PowerShell in the checkout and run `npm.cmd ci` once, then `npm.cmd run demo`. Open the printed loopback URL in Edge or Chrome, use the role switch in the demo header and stop the server with Ctrl+C. The command should report an occupied port clearly and start with synthetic defaults. Project keys, Supabase accounts and Playwright Inspector are unnecessary.

## Launch the first milestone on Windows

From the checkout on `dev/reconciliation`, install Node.js LTS and run these commands in PowerShell.

```powershell
npm.cmd ci
npm.cmd run demo
```

Open **http://127.0.0.1:4177/** in Edge or Chrome. Use the bilingual demo bar to enter as Guest, any of the five members or Noa, the simulated Founder. Use the app's language control to switch direction. Try the Spiral grid and photo detail, then use Founder Studio to preview, save and publish a title. Switch back to Guest to see the published title. **Reset demo** restores the seed and returns the browser to Guest. Use Ctrl+C to stop the server.

The server uses simulated identities, three staged JPEG illustrations and an ignored `.jawl-demo/state.json` for Studio history. Role and display preferences stay in the demo browser. A separate Vite config pins the API to loopback and blocks external resources. The local Studio handlers support drafts, publication and rollback with version checks. Configuration schema enforcement remains in the production backend. Wallet balances are read-only. Reporting, Discovery submissions, assessments, approvals, transfers, voting and scheduled publication are later milestones. Unsupported API operations return a local error.

The next checkpoint should connect the catalog report and proof upload to Founder review and the demo ledger, then add Discovery and community review against the same state. Use the scenario IDs and amounts in [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md).

## Catalog reporting walkthrough

On Windows, stop the running demo with Ctrl+C and run the following in PowerShell. This assumes the checkout is in your user folder. If you cloned it elsewhere, use that path in the first command.

```powershell
Set-Location "$env:USERPROFILE\JAwL-demo"
git switch dev/reconciliation
git pull --ff-only origin dev/reconciliation
npm.cmd ci
npm.cmd run demo
```

Open http://127.0.0.1:4177/. Existing Studio versions carry forward. Reset is optional and clears Studio edits, submitted demo reports and demo photo uploads.

1. Select Yael, open **Report → Energy savings estimate**, choose **Workshop LED**, enter 2 hours, and calculate **72,000 J · 72 JAwL**.
2. Upload the synthetic file `demo/photos/workshop-led.jpg` from the checkout. To exercise public publication, check member and guest consent before submitting. Confirm the pending report in **My reports**.
3. Switch to Noa, open **Review queue** and view the proof. Check **Approve photo publication** and approve the report. Confirmation shows 72 JAwL. A repeated approval returns the original award.
4. Switch to Yael and check **Wallet → My wallet**. From the reset seed, her balance moves from 45 to 117 JAwL with one new reward receipt. Switch to Guest and open the Spiral grid to see the published photo. A member-only or private submission remains absent from Guest. Withdraw sharing in **My reports** to remove the photo without reversing the reward.

This demo uses one published activity with the seeded 1,000 J per JAwL conversion. Uploaded JPEGs, report snapshots and review decisions are stored together with Studio versions in the local state file. Demo proof verification and review simulate application behavior. Later sections cover Open Discovery, governance and action authoring.

### Founder Windows QA at 615f432

| Finding | Triage |
|---|---|
| User names visible only on hover | Demo selector styling defect. Explicit light control colors added. Recheck native dropdown rendering on Windows. |
| Reporting form absent and existing action selector empty | Missing demo catalog. The seeded Workshop LED now appears in both the estimate form and Founder action selector. |
| Wallet shows no available balance | Demo returned an empty asset list. The demo now shows seeded balances and approved report credits. |
| Currency Policy shows no editable rate | Missing demo currency policy row and publish handler. Production defect unconfirmed. |
| Action templates load but preview has no result | Missing demo template preview RPC. The member estimate RPC for the seeded action is now supported. |
| Governance form appears without proposals | Missing demo proposal fixtures and handlers. |
| Long Studio and unused desktop width | Founder-observed usability issues in the rendered UI. Reproduce on the standard application before changing shared layout. |
| Branding mixes Hebrew and English | Confirmed demo fixture issue. One bilingual title string appears in both locales. |
| Spiral sample content needs more variety | Demo content limitation. Report publication now adds photos interactively. Expand the starter collection separately. |

The Founder completed the first Windows walkthrough. The second milestone was verified locally in Chromium on Linux. No hosted application defect was confirmed by the Windows demo alone.

## Open Discovery and community assessment walkthrough

Use the same Windows update commands above. Keep `.jawl-demo/state.json` and leave **Reset demo** alone to retain local Studio edits, catalog reports, photos and earned rewards. Discovery data initializes alongside the existing state on first use. The seeded Daniel example is available after updating, even with existing catalog data.

1. Select **Daniel**. Open **Report → Environmental discovery**. Upload `demo/photos/drying-rack.jpg`, enter “ייבשתי כלי גינה על מתלה ללא מאוורר / I air-dried garden tools on a rack with the fan off,” and select member and guest consent. Submit without estimating joules. The original proof stays private.
2. Switch to **Noa** and open **Discovery photo review**. Inspect the proof, record a reason and choose **Approve photo only**. Open the newly shared photo in the Spiral grid. It shows **Energy assessment pending** in both languages. Guest view keeps the photo anonymous. Publication grants no wallet credit.
3. Switch to **Yael** or **Amir**, open the new photo and select **Request more information**. Ask “כמה זמן המאוורר היה פועל? / How long would the fan have run?” Under **Propose energy savings**, enter 27,000 J, formula `15 W × 1800 s`, measurement `1800 s`, assumption `fan off for the full interval`, and reference `synthetic watt-meter reading`. The separate seeded drying-rack photo already has a question and estimate for immediate exploration.
4. Switch to **Daniel**. In **Report → Environmental discovery**, open **Assessments and information requests** on his submission, expand the question and reply “חצי שעה לפי הטיימר / Half an hour according to the timer.”
5. As **Noa**, open **Discovery energy review** and inspect the proof. Expand an estimate, use **Copy into final calculation**, verify the joules and evidence, enter a decision reason and confirm. At the seeded conversion of 1,000 J per JAwL and default reward limits, 27,000 J yields **27 JAwL**. The submission pins the conversion rate. The decision uses the current Discovery cap, rounding and daily and weekly limits.
6. As **Daniel**, open **Wallet → My wallet** and check one 27 JAwL reward receipt and the balance increase. Open the same Spiral photo to see approved energy. Reopen after restarting the server to check persistence.
7. For a different published photo, select **Energy savings could not be established** in the energy review, give a reason and confirm. The photograph stays visible within its consent settings and the wallet gains no credit. Either the new photo or the seeded example can be used for this path. Use separate actions when demonstrating both paths, since energy decisions are final.

The demo uses synthetic proof verification and local versioned decisions. Currency, transfers, governance and the local inbox are described below.

## Wallet and transfers

As Yael, open **Wallet → My wallet**. Find `amir_demo` by exact username, enter **5.125**, and confirm. From the reset seed, Yael moves from 45 to 39.875 JAwL and Amir from 30 to 35.125. Switch roles to see both views of the same receipt, with the counterparty named in the selected language. Try an amount above the available balance to exercise rejection. Transfers are local synthetic points and carry forward on restart.

## Community governance

Open **Votes → Governance** to see a proposal awaiting Founder review, a live vote for a shared drying station, and a closed lighting audit. As Maya, submit a new proposal. As Noa, publish it and then open voting. Return as Yael or Amir to vote. Send a transfer after voting opens and compare the wallet to the unchanged **Your weight** figure. The seed includes a closed result so you can inspect history immediately. New votes use the configured deadline and the policy bound to that proposal.

## Founder currency and catalog walkthrough

As Noa, open **Currency Policy**, enter 2,000 J per JAwL, check the conversion preview and confirm. Expand version history to see both rates. Open the action designer and choose **Workshop LED** to preview an existing action, or start with **Electric dryer cycles avoided**. Calculate the sample, save a draft, calculate again and publish. Switch to a member and choose the published action under **Report**. Pending reports and Discoveries retain their original rate at review, even after a change to the global rate or action.

The local catalog evaluator supports the visual builder's arithmetic, conditional nodes and coefficients. The hosted evaluator also validates dimensional units. Reusable policy authoring is described below.

## Personal photos, profiles and notifications

Open **Account → My photos** to review your catalog proofs and Discovery history, including submissions that are private or awaiting review. Use **View proof** to enlarge a photo and **Withdraw sharing** to take it out of the Spiral. Your earned credit remains in the wallet.

As Amir, browse the Spiral grid and open the workshop lamp or shared tool shelf. Yael's opt-in **Read-only member profile** shows her authorized shared photos. Guest view does not include her profile or name. The cycle parking and tool shelf examples give the member Spiral more variety without adding simulated credits.

Send Amir a transfer or open a new vote, then switch to Amir and open **Notifications**. Mark the notice read and reload. This local inbox also supports new report decisions, Discovery energy decisions and new community discussions subject to the demo participation setting.

## Founder layout and language

Use the links at the top of **Founder workspace** to jump to overview, Studio, catalog and energy policies, review, or members. The signed-in layout uses more desktop width and remains single-column at small widths. The identity picker follows the app's language and uses explicit text and background colors. The original bilingual seed title now displays the neutral JAwL brand and separate Hebrew and English welcome copy. Saved custom titles and account data carry forward.

### Short Founder checklist

1. Enter as Yael, send Amir 5.125 JAwL and check both histories. Open Amir's inbox and mark the transfer read.
2. Submit a proposal as a member. As Noa, publish it and open voting. Vote with Yael, then transfer again and confirm the captured weight still matches the pre-transfer figure.
3. As Noa, preview a new currency rate, publish it, and check history. Preview and publish a catalog draft, then select it as a member. Check that an older pending submission still uses its own conversion.
4. In **Account → My photos**, view a private image. Open Yael's read-only profile from a shared photo as a member. Switch to Guest and check that the contributor identity is absent.
5. Switch between Hebrew and English and check the native Windows selector. Stop and restart the demo and repeat the balance and vote checks. Keep the local state file and skip Reset to preserve data.

Limitations of this rehearsal include the demo-only formula evaluator, synthetic identity and proof checks, optional profile metadata only for the opted-in seed member, and the local inbox. Notifications do not send email or push messages. Proposal and action data remain synthetic.

## Scheduled publication, reusable rewards and advanced Discovery

Save a Studio draft, enter a future UTC time, and schedule it. Refresh after the due time to see the new published version. Cancel a different scheduled draft and verify it remains in history. The local timer checks once per second while the demo is running and processes overdue work on restart. A newer Studio save supersedes an outstanding schedule. The production timer uses its own separately configured facility.

In the action designer, open **Catalog reward policy**, preview terms, publish a policy version, and apply it to the action before saving the action version. Editing a policy creates a new version. Older action definitions and pending conversion rates stay pinned.

As Noa, hide an assessment and verify it disappears from the member's history, then restore it. As an assessor, revise an estimate and check both versions. After approving a Discovery's energy, select it in the designer's promotion panel. Map the calculation to a referenced action whose sample reproduces the approved joules. Save an inactive draft, review it, then enable and publish it as a new action. The original Discovery and award stay in history.

Open **Reward corrections**, load a demo award, and enter a lower total with a reason. For example, change 27 JAwL to 20. The wallet shows a separate debit of 7 JAwL. The original award, measured joules and existing voting snapshots stay visible. The demo rejects a correction that the current balance cannot cover.

The action designer now offers **Guided action editing**. The three steps cover action details, measurements and calculation, then reward, preview and publication. Turn guided editing off for the full editor. The same fields, saved versions and calculation result carry across both views. The member Spiral adds staged summer shading and rainwater examples with undetermined energy and no points.


## Verification and handover

Start the evening review with the [Hebrew Founder walkthrough](FOUNDER_WALKTHROUGH_HE.md). Keep the current demo state file for upgrade and restart checks.

Run `node --test demo/lifecycle.test.mjs` to repeat the independent loopback test. It starts a separate Vite instance on port 4186 and removes its own temporary state directory after completion. It checks real synthetic JPEG uploads, legacy state compatibility, rate changes, catalog and Discovery approval, promotion, transfer replay, reward correction, voting snapshots, scheduled publication after restart and photo withdrawal. The standard browser suite exercises the app against fixtures. The loopback test uses the demo backend and a real on-disk store. Hosted Supabase acceptance and native Windows visual review remain separate.

### Windows walkthrough regressions after 51a1d31

The combined verification now opens the real demo with a saved Studio configuration from 34ec301. Both Founder and member must obtain 36,000 J and 36 JAwL for one hour at the opening currency rate, even with a tighter daily limit than the per-report cap. Named field identifiers also work. This test uses the same UI and loopback adapter as the Windows launcher. The original Windows state file was unavailable.

Use a JPEG, PNG or WebP of up to 12 MB. The browser processes it to a JPEG up to 5 MiB. The demo accepts that same processed size and allows 12 uploads per identity per UTC day across both entry points. Submission limits apply separately. Existing evidence stays on disk. In energy review, complete the calculation and reason, open the proof and check the reward in the confirmation. Selecting an assessment links its provenance. It does not inspect the evidence or replace the final calculation.
