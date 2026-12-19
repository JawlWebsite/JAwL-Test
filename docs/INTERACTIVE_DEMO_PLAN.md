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
