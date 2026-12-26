# Visual acceptance

## VR-1 · 2026-12-26 · awaiting Founder review

Branch `design/visual-redesign`. Screenshots are in `docs/screenshots/vr-1/`, with four matching `before-` images. They show synthetic demo data in local Chromium. The dark bar at the top belongs to the demo, not the app.

| Before | Now |
|---|---|
| Photos scattered, some outside the frame on wide screens | Photos follow one spiral arm that fits the frame, and a fainter arm shows where it grows next |
| Every button was a dark full-width bar | One main action stands out, ordinary actions are light, destructive actions are outlined in red |
| Closed sections looked like loose text | Each section is a card with an arrow |
| Founder workspace was one long page with links on top | A side menu on wide screens and a scrolling strip on phones and tablets |
| Studio preview showed very large icons | The preview matches the real tabs |

Second pass, the other screens in the style of the Spiral screen. Before and after images are in `docs/screenshots/vr-1-screens/`, and `before-` there means after the first pass. They replace the Report, Votes and Founder images in `docs/screenshots/vr-1/`.

| Screen | Change |
|---|---|
| Report | Title and figures at the side, forms on the lit panel. On phones the figures come before the forms |
| Wallet | Balance at the side, transfer and transactions on lit panels |
| Votes | Proposals on the lit panel, full width |
| Wallet and Votes when closed | A large panel with the leaf arm instead of a thin row |
| Account photos, Founder queue, Welcome | The same lit panel |

Third pass, colours. The dark green look of the Spiral screen is the default on every screen, and Light stays in the theme selector. Images are in `docs/screenshots/vr-1-dark/`, where `before-` is the earlier light default. Text on solid backgrounds measured at least 4.5:1 on every captured screen.

Please check: the Spiral arrangement, the Rubik typeface, and the cream and green balance in light and dark. Try the Founder's palettes in Studio too.

Limits: the illustrated icons and action photography of the reference images are still not reproduced, since they need artwork you approve. Wallet and Votes still start closed. The review text below describes the previous pass, which this one replaces visually.

# Two-screen visual acceptance · 2026-12-21

Starting checkpoint: `99cc631` on `dev/reconciliation`. The three Founder-provided images were visually available in the request: the original green application, the JAwL Founder dashboard mockup, and the JAwL member/reporting mockup. Existing functionality and decisions took priority; the original green application set the visual language, then the two JAwL mockups guided composition.

## What changed

- The app shell has a calm cream and lime background, a compact header, consistent local SVG navigation icons and an accessible mobile bottom bar. Founder-controlled tab order, labels, custom icons, colors and appearance previews remain available.
- Member Report opens the real catalog form, keeps Discovery and history beside it, and presents existing wallet and physical-joule figures separately. Estimates retain their existing calculation, proof, consent and approval rules. The proof input and estimate result received clearer visual treatment.
- Founder operations sort nonempty queues first, use a responsive two-column mobile and three-column desktop grid, distinguish zero counts, and retain individual record links. Studio remains a separate section. No queue count or metric was invented.
- The initial visual pass revealed that nested Studio preview tabs were inheriting fixed mobile navigation and covering real controls. Scoping the mobile bar to the actual app navigation restored the affected browser workflows and preview contrast.

## Reference deviations and limitations

The references' CO₂ figures, slogans, greeting, fictional counts, optional-photo suggestion, large illustrations and third-party branding were not copied. The reference's dimensional mini-illustrations are represented by lightweight original SVG line icons and tonal icon surfaces; this remains the largest fidelity gap. Founder Studio and other secondary screens use shared shell styling, without a bespoke redesign. The unexplained persisted Windows conversion-rate change remains open and untouched. Screenshots use synthetic local demo data; no hosted behavior was verified.

## Visual review

Self-assessment against the requested rubric: reference fidelity 18/25; layout 17/20; typography 13/15; cards and icons 12/15; navigation 9/10; responsive and RTL/LTR 9/10; application consistency 5/5. **Total: 83/100.** This is below the 85 target, chiefly because the reference's illustrated icon language and richer action imagery are absent. It is not Founder approval.

Before and after screenshots are in `docs/screenshots/visual-redesign-final/`. They are real local Chromium captures from a disposable copy of persisted synthetic demo state. The final set covers Founder Hebrew desktop and mobile, Founder English desktop, member Hebrew desktop and mobile, member English mobile, a calculated catalog report and mobile dark mode. Additional 360px captures document narrow-screen readability. The demo's own identity banner is present in screenshots and is not part of the hosted interface.

## Verification and Windows walkthrough

Verification at this checkpoint: `npm run build` passed; `npm test` passed **26/26**; `CHROMIUM_PATH=/usr/bin/chromium node --test demo/*.test.mjs` passed **10/10**; `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` passed **38/38**. The real local demo browser passed **10/10** visual checks across roles, languages and widths, with zero page errors or horizontal overflow. The Founder queue link opened its corresponding energy decision. The catalog form produced **5,040,000 J** and **2,520 JAwL** from a synthetic quantity and still required a photo. Dark mobile and keyboard focus were inspected. These results are local or mocked, not hosted verification. The demo lifecycle uses a disposable copy of synthetic state and does not reset the Founder's Windows data.

To update an existing Windows checkout, stop the old demo with Ctrl+C and run in PowerShell:

```powershell
Set-Location "$env:USERPROFILE\JAwL-demo"
git switch dev/reconciliation
git pull --ff-only origin dev/reconciliation
npm.cmd ci
npm.cmd run demo
```

Open `http://127.0.0.1:4177/` while PowerShell remains open. Do not press **Reset demo** if you want to preserve local synthetic history. Review as Yael Rimon and Noa Barak in Hebrew and English, including a narrow browser window.
