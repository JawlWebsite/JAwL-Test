# Synthetic demo scenarios

One fictional community, גינת השקד / Almond Garden. Reset restores the records below and starts as Guest. Use stable fixture IDs and dates relative to the demo clock. Names, measurements and photos are invented for the local demo.

| Username | Display name | Active role | Opening wallet |
|---|---|---|---:|
| noa_demo | נועה ברק / Noa Barak | Founder, simulated MFA | 0 |
| yael_demo | יעל רימון / Yael Rimon | Member | 45 |
| amir_demo | אמיר שקד / Amir Shaked | Member | 30 |
| lior_demo | ליאור גפן / Lior Gefen | Member | 15 |
| maya_demo | מאיה אלון / Maya Alon | Member | 9 |
| daniel_demo | דניאל תמר / Daniel Tamar | Member | 0 |

## Energy and photos

Use currency version 1 at **1 JAwL = 1,000 physical J**. Seed published catalog versions with the formulas below and configured limits above the individual test awards. Pin action and currency versions at submission. The measurements are illustrative inputs.

| Owner | Activity and calculation | Seed state | Synthetic JPEG and visibility |
|---|---|---|---|
| Yael | מנורת לד בסדנה / Workshop LED, 10 W saved × 1 h × 3,600 = 36,000 J | Approved, 36 JAwL | `workshop-led.jpg`, lamp on a bench. Photo approved with member and guest consent. |
| Amir | כיבוי מסך בהפסקה / Screen off during break, 10 W × 1 h × 3,600 = 36,000 J | Approved, 36 JAwL | `screen-timer.jpg`, blank screen beside a timer. Private proof. |
| Lior | תאורת מחסן חסכונית / Efficient storeroom lighting, 5 W × 1 h × 3,600 = 18,000 J | Approved, 18 JAwL | `storeroom-led.jpg`, LED fixture. Photo approved for members only. |
| Maya | ניתוק מטען במצב המתנה / Unplug idle charger, 2.5 W × 1 h × 3,600 = 9,000 J | Approved, 9 JAwL | `charger-meter.jpg`, meter next to a charger. Private proof. |
| Daniel | כיבוי מאוורר בחדר ריק / Fan off in empty room, 20 W × 0.5 h × 3,600 = 36,000 J | Pending report with estimate and no credit | `fan-timer.jpg`, unshared proof for Daniel and authorized Founder review. |
| Daniel | ייבוש ציוד ללא מאוורר / Air-dry equipment without a fan | Open Discovery photo approved with member consent. Energy pending and joules unknown. | `drying-rack.jpg`, equipment rack. Members only. |

Use distinct staged images without faces, locations or identifying metadata. Public Spiral displays the workshop lamp. The member Spiral also shows the storeroom and drying rack. Keep private proof out of both galleries. Guest projections omit contributor identity. To exercise publication withdrawal, withdraw the drying rack consent after reviewing it and check that the shared photo disappears.

## Community assessment and approval

For Daniel’s drying rack, seed Yael’s question, כמה זמן המאוורר היה פועל? / How long would the fan have run? Daniel replies, חצי שעה לפי הטיימר / Half an hour according to the timer. Yael estimates **36,000 J** using 20 W × 1,800 s. Amir independently estimates **27,000 J** using 15 W × 1,800 s. Each records the assumed baseline, duration and a fictional evidence reference, such as a label or meter note. Daniel’s fan report concerns a separate room and measurement window.

The Founder can review both estimates and explicitly approve 27,000 J using the measured baseline. Expect 27 JAwL once, the same photo entry with updated energy and preserved assessment history. Replay approval and verify the wallet stays at 27. Review Daniel’s separate pending catalog report in another walkthrough step.

## Wallet and governance

Opening balances come from the four approved awards and a settled historical transfer of 6 JAwL from Amir to Yael and 3 JAwL from Lior to Yael. Expect **99 JAwL total**. Keep one receipt per transfer and two corresponding wallet views.

- **Draft** by Maya, מד צריכה להשאלה / Loan a plug-in power meter. Submit for Founder review, publish and open voting. Use a future deadline. Exercise the normal publication stages.
- **Voting** by Lior, עמדת ייבוש משותפת / Shared drying station. Seed a linear voting snapshot from opening balances, with Yael voting yes and Amir voting no. Show both weighted totals and the configured quorum and approval rules.
- **Snapshot check** from the reset state. Transfer 5 JAwL from Yael to Daniel. Wallets become 40 and 5 and total supply stays 99. Repeat the same transfer request and expect the same receipt. The open proposal keeps Yael’s weight at 45 and Daniel’s at zero, even if Daniel later receives an approved reward. A new voting window can capture the changed balances.

See the [interactive demo plan](INTERACTIVE_DEMO_PLAN.md) and [data model](DATA_MODEL.md).

The [Hebrew Founder walkthrough](FOUNDER_WALKTHROUGH_HE.md) adds the scheduled Studio, guided catalog, promotion and correction scenarios.
