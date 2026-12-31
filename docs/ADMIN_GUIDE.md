# Founder Studio

Sign in as the designated founder and verify the authenticator code. Add the backup authenticator on a separate device. Keep recovery codes offline. The registration backlog counts incomplete username registrations older than an hour and shows how many exceed 30 days. Age alone never authorizes removal. Membership decisions and invitations take effect when submitted. Studio edits follow a separate draft and publish process.

1. Review the published version and any newer draft. Open **Brand and language** to change the name, built-in mark, palette, accent color, light or dark mode, typeface, text size and default language. **Follow device** respects the visitor’s preference. Accent colors apply to links, section headings, totals and the active tab. **Reset branding** returns the name and appearance controls to their defaults in the editor. Check the preview and review the changes before publishing.
2. In **Bilingual content** fill both Hebrew and English for each enabled field. Leave both empty to use built-in defaults. Add, reorder or remove headings, paragraphs, cards, FAQ entries, dividers, internal links and page buttons. Content is plain text. The announcement is for active members. Rules and privacy information appear during registration. Review these with the founder before public use.
3. Review registration mode and methods. Disabled provider switches require infrastructure setup. Turning off new registrations must leave existing login access intact.
4. Check the page preview in both languages. Switch widths to check wrapping. Save a draft to resume later. Drafts are private to founder sessions with MFA. Each save creates a version. A newer version from another session blocks stale writes.
5. Review each changed field. Published shows the current value and In editor shows the proposed one. Compare tab positions by module and text blocks by position. Publish and confirm. This creates a new version effective immediately for subsequent reads. Verify it on the next page load as a guest and as a member. Previous membership decisions and balances are preserved.
6. To restore a prior publication, open **History and import**, load it and check the preview and changes. Confirm **Restore version** to publish a new copy with the source version recorded in the audit log. Editing the copy first or loading a draft uses normal publication. The server rechecks the configuration and provider readiness. Import validates a settings JSON file before replacing local edits. Export validates the editor contents, including any unsaved changes. Keep exports private because they can include member announcements. Never enter keys, passwords, personal records or recovery codes. Settings exports cannot restore accounts, photos or transaction history.

If a different session saves a newer version, export your valid edits before reloading. Review the newer version before reapplying your changes. Importing an export replaces the editor contents and does not merge them.

The editor currently covers a subset of the specification. Uploaded logos and full page layouts still require development.

## Public content

In **Bilingual content**, expand **Information and instructions**. Fill in the sections you need in both languages. About, How JAwL works, Help and Energy calculations and rewards appear as expandable sections near the footer for guests and members. The login and registration instructions appear with the corresponding guest form. These fields are public.

Choose **Add content block** on the landing page. For **FAQ entry**, fill in both the question and answer in both languages. Use **Internal link** or **Page button** to point to a completed information section. Choose a destination from the list and try the link in the preview. To retire a destination, remove or redirect its links before clearing both translations. The server rejects broken destinations. Paste plain text. HTML is displayed literally.

## Navigation and Spiral

Open **Brand and language** to change the name of the points, choose where the main menu is on a computer (by default at the top for members and at the side for the Founder), and choose a picture as the logo. The points name changes only what is shown, not balances or history. The picture appears in the header after publication, while the phone app icon stays the coin. **Reset branding** returns all three to their defaults in the draft.

Open **Navigation and Spiral**. Give each tab a short Hebrew and English label, pick an icon and move it up or down. Choose a visible default before hiding the previous default. Members start from the default tab. While it is Report or the Spiral, the Founder starts from the workspace. Account stays available. Clear a module’s checkbox to hide its member tab or select it again to restore it. This affects presentation only. Sign out, safety and Founder Studio remain reachable. The guest gallery remains independent of member tab visibility.

Choose Spiral or Grid, the starting Spiral zoom, thumbnail size, spacing and background. Numbers in the preview stand in for photos. Review both languages and widths. **Reset navigation** restores the five original tabs and gallery settings in the editor. Save a draft or publish to persist your changes. Publishing applies to subsequent page loads. Members can still switch gallery views and zoom locally.

## Add an action

In the energy section open **Add an action**. Choose a ready action or a new one, write the name and what to photograph, choose a category and how often it is rewarded, then **Publish**. A new action here records no energy saving and earns only under a fixed reward. For a calculated saving use a ready action or the advanced editor below.

## Advanced action editor

Choose a saved action or start a new one. Enter names and field labels in both languages. Record the source, assumptions and accounting boundary. Give each numeric input a unit and range. The field code stays stable when you rename a label.

To start with a worked example, select **New action from template** and confirm. Save any current work first. A template starts a separate action with a fresh identifier. It does not edit the saved action or issue any points. Review the suggested labels, units, ranges and cap. Fill in assumptions and sources before saving. Use only verified savings for real activity.

| Example | How the template computes joules |
|---|---|
| Electric dryer cycles avoided | Multiply the number of genuinely avoided cycles by a provisional 5,040,000 J per cycle. Drying time is irrelevant. |
| Measured reduction | Subtract actual use from the baseline, both in joules. A negative result fails validation. |
| Bus instead of car | Multiply displaced car distance by the provisional difference between 2,000,000 and 800,000 J per passenger-km. Document occupancy and use the operational transport boundary. Exclude manufacturing and metabolic energy. |
| Power and hours | Multiply watts avoided by hours and 3,600 seconds per hour. |
| Power and minutes | Multiply watts avoided by minutes and 60 seconds per minute. |
| Measured electricity | Multiply kWh saved by 3,600,000 J per kWh. |
| Identical devices | Multiply device count by watts avoided per device, hours and 3,600. |

Changing a field unit leaves the formula unchanged. Review each conversion and test the result again. Use the same action selector to edit an existing version and change a coefficient by editing its constant. Review the displayed expression, then calculate the estimate again before publication.

The formula editor for a blank action starts with a multiplication. Select a field, a constant, or another operation for each operand. Nested operations are parentheses. The final value must be joules. For example, for avoided electric dryer cycles, select the cycle count on the left and enter 5040000 on the right. This provisional coefficient assumes 1.4 kWh per avoided cycle. It needs local review.

Set joules per JAwL and a per-action ceiling. Enter realistic test inputs and calculate an estimate before publishing. The same database evaluator checks member inputs. Test values are visible on published definitions, so never use actual personal data. Saving a draft leaves the previous publication available. To retire a definition, turn off availability and publish a new version. Editing does not change earlier versions. An estimate alone never credits a wallet.

Open **Category and action guidance**. Optionally pick a built-in icon and assign an order from 0 to 9999. Smaller numbers appear first. Reuse the same two category labels to group actions under a member filter. Enter a description, practical instructions and exactly what a proof photo should show. Complete both languages for each field you use. The live preview appears in the editor. Members and reviewers see the guidance from the relevant version. Proof is still mandatory, and publication of a photo requires separate permission.

Under **Report questions**, add up to eight text, checkbox and dropdown questions. Supply both translations. Text answers allow 500 characters. A required checkbox must be checked. Give each dropdown two to eight distinct choices in both languages. Answer required questions in the sample before preview. Use fictional sample answers because the published action definition includes them.

A member’s actual report answers are available to that member and the MFA founder. The Spiral receives only the numeric measurements. Editing choices later leaves previous reports attached to their original labels. Avoid asking for personal information. Use numeric fields for all calculations.

The editor supports required numeric inputs and six arithmetic operations. The author must review physical units and scientific assumptions. Unit selection does not perform automatic dimensional analysis.

## Reports and proof

After a founder publishes an active action, open the energy calculator, choose the action, enter values and calculate an estimate. Attach a proof photo (JPEG, PNG or WebP up to 12 MB). The browser recompresses it to a JPEG no larger than 5 MiB. Sharing with members starts on and can be switched off before sending. Guest sharing starts off. The line above the send button names who may see the photo once it is approved. Submission creates a pending review. Use My reports to check decisions, reply to a clarification or withdraw consent.

Open Review queue with founder MFA. Use **Older reports** and **Newer reports** for other pages. Choose View proof and Enlarge proof to inspect details, then Close or press Escape. Inspect the original inputs, assumptions, proof and consent. Add a reason for a correction, rejection or clarification. Approval requests an exact reward quote before confirmation. The database credits a given report once, even on a repeated approval. A founder's own report earns zero. The Spiral requires action approval, separate photo approval and member sharing consent. Guests additionally require explicit guest consent. Review faces and identifying details before approval. Active viewers see the display name and action details. Guests see only the processed photograph. Withdrawal leaves rewards intact. The proof viewer downloads privately on demand. Previously downloaded copies cannot be recalled.

On the card of an active member under **Members**, **Trust permissions** lets the site decide for you: approve catalog reports, add their points, and publish photos the member chose to share. Tick any of the three and press Save permissions. They apply to new reports only, and clearing them applies to the next one. Automatic approval needs an action with a daily or weekly limit. A similar report within 24 hours, a reached limit and a report without points still wait for you. Points or a photo that you did not permit stay in the review queue, where declining needs a note. Open discoveries always wait for your energy decision. Suspending a member ends their permissions.

Under **Members**, **Credit a member for an action** records an action the member told you about or that you saw. Choose the action and quantity, calculate, choose the member, write what you saw or were told and confirm that you asked what they would have done otherwise. A photo is optional. Members see it in the Spiral at once without a name, guests do not. The name appears after the member agrees in their history, and the member may remove the photo. The member is told and sees that you reported for them. The calculation and limits are those of an ordinary report. An identical report of the member within 24 hours blocks the credit. A person can be credited only after entering for the first time and accepting the rules. Correct a mistake under **Reward corrections**.

The report form asks for an action, a photo and sharing, with optional notes. Every report counts as one of the action's unit, or as the **Report default** you set for the field in Studio. For an action in km the member enters the distance. When one cannot be counted, such as a meter reading or several quantities, the report shows **Not yet estimated** in the review queue. Enter the quantity and answers there and press Calculate estimate, then approve the exact sum as before. If you do not know the quantity, ask for clarification. Automatic approval does not apply to a report without a quantity.

While a report waits for a decision you can correct its quantity: open **Update quantity** (עדכון כמות) on the report in the review queue, enter it and press the button. The saving and points are calculated again with the same formula, and only your approval pays them. The original stays in the audit log. Needs migration 0065.

## Wallet

An active member can review each asset separately, see earned JAwL and pending estimates and check approved savings by accounting boundary. Estimated linear voting power is the current eligible balance. A later voting snapshot may differ.

Enter an active recipient's exact username and check their display name. Enter the amount and confirm the recipient again. Save the receipt number. If the network interrupts confirmation, retry with the same recipient and amount in the same tab. The same request ID is retained there. Verify history before clearing an unresolved request or using another tab. Never repeat a transfer with a fresh request ID unless you intend an additional transfer.

## Safety

Press the logo to open Notifications, to refresh decisions, incoming transfers and rewards and mark them read. Active members can report a shared photo from its detail view or send a concern. The Safety section also accepts account-deletion requests. A request never deletes records automatically.

With founder MFA, review the request and inspect the proof if needed. Hide photo immediately revokes gallery approval. Record the reason in language appropriate for the requester. Recording a decision on a deletion request only documents its review. Handle any authorized privacy action separately and preserve transaction history.

## Governance

Every active member can submit a proposal regardless of points. Provide a category, description and rationale. A draft is private. After submission the founder may ask for clarification, reject with a reason or publish for active members to read. Choose Open voting when ready. This freezes eligible members and voting weights and starts the deadline.

The first policy uses linear JAwL weight, seven days, 20% quorum and strictly more than 50% support. Change settings under Voting policy for new proposals. The policy attaches when a proposal is first saved, even as a draft. Opening an equal or square-root vote requires approval-based admission. Review duplicate-account risks before use.

A voter may change their choice if the frozen policy permits. Use Refresh to get new totals. Any active member can finalize after the server deadline. An approved proposal enters implementation review. Record progress and explain infeasible decisions. Results never execute code or transfer points.

## Forum

Members discuss in the **Community** tab. Guests see nothing. Display names are shown to active members.

Open **Forum settings** there to decide whether the forum is open, who starts topics and who replies, a required JAwL balance (nothing is charged), prior approval, daily limits, categories and guidance text. Publishing creates a version. **Restore version** loads an earlier one for editing, and you publish it again. Changes apply from then on. Existing discussions stay.

Reports and posts that wait for approval appear under **Needs attention**. Hiding, declining, closing and restoring need a reason, which the author sees. Actions are audited without the text. A member can remove their own post. You can still read it.

**Turn into a proposal** opens a proposal linked to the discussion. It follows the usual review. When a vote changes a forum rule, choose the decision while publishing the settings, and the proposal shows the update. A vote never changes settings by itself.

## Knowledge library

The second part of the **Community** tab holds articles, guides, links and workshops. Members suggest and you approve under **Needs attention**. An approved item is edited only by you, unless you turn approval off.

A workshop can have a number of seats and a required JAwL balance. Nothing is charged. When it is full, members join a waiting list, and a freed or added seat goes to the first in line with a notice. A member whose balance has since dropped keeps their place. Meeting details appear only to registered members, the host and you. You and the host see the participants. Changing the time, place or meeting details, or cancelling, notifies everyone registered and waiting.

**Knowledge library settings** decide who suggests content and workshops, approval, the waiting list, the daily limit, categories and content types, with versions and restoration as in the forum.

## Note to the author

Open a forum topic or a library item that someone else wrote. Under **Note to the author** write up to 1,000 characters. While the content waits, **Approve and send note** does both at once. **Send note** sends only the note, at any time. Only you and the author see it, and the author gets a notice. A sent note cannot be changed or deleted, and the author cannot answer it privately. Use the forum for a conversation.

## Help with password recovery

A member who forgot the password and has no recovery code chooses **Recover password**, then **I have no recovery code**, and gets a request code. Under **Members**, type the code they give you and press **Check request**. Make sure in a call or in person that it is really them, write how you identified them, and approve. They then have two hours to choose a new password in the same browser. You never see a password or a key. Anyone can start a request with a username, so a code alone proves nothing. Do not approve if you are unsure. Your own Founder login, suspended members and members of more than one community cannot be recovered this way.

## Reuse store

The third part of the **Community** tab holds objects only, never money. A member offers an object with a photo. After you receive it, press **Confirm receipt** and active members see it. Members request to borrow it for a number of days or to keep it. The days count from the moment you press **Approve and hand over**.

At the top you see offers, requests and loans, with late loans marked. Only you see who holds an object. The borrower sees their own late mark. Press **Confirm return** when it is back. **Lost or broken** closes the loan and takes the object out of the store. Every request stays in the object's history.

In **Reuse store settings** you can turn off your approval. A request is then approved at once, and after each return the object passes to the first in line. You can also set who offers and requests, borrowing or keeping, the line, the longest loan, limits, categories and conditions. A member who is suspended keeps an open loan until you close it.

## Dashboard and reports

The Founder workspace shows one section at a time. **Daily management** holds the overview, reviews and members. **Advanced settings** holds content, the catalog and energy policies. Moving between sections keeps unsaved edits. Each overview card counts everything that waits, shows the oldest records first and adds more with **Show more**. A dash instead of a number means that the queue could not be read. The founder dashboard refreshes counts on request. It displays membership queues, pending reviews, proposals, safety requests, transfers, issued JAwL and branch status. Monthly totals use UTC and separate action versions and accounting boundaries. CSV contains monthly energy rows with stable action identifiers. JSON also contains summary counts and branch metadata. Neither file is a backup. Audit history is available in pages of 20 entries. Protect exports as community records.

Do not import historical balances through configuration or manually update balances. A future one-time opening-balance tool must validate source identities, resolve duplicates, reconcile totals, preview errors, require authorization and write idempotent audited entries.

## What you can change yourself

Use Studio to publish bilingual pages, change navigation, manage registration and invitations, set voting rules and adjust the Spiral. In the action designer you can publish new actions, add fields, define an alternative entry unit per field, adjust constants, preview calculations and set caps and rounding without deploying code. Verify sources and use fictional preview answers.

New operators, new measurement dimensions, hardware adapters and external services still need development. Provider credentials, backups, upgrades and owner account recovery require protected operator access. Never share recovery codes. Only the Founder can approve reports. If access is lost, pause approvals and follow the owner recovery procedure.

Check **Possible repeat claims** when reviewing. The count covers matching numeric answers within 24 hours on either side of submission, for the same member and action version. Rejected reports are excluded. Repeated activities can be legitimate. Compare evidence and ask for clarification. Photo similarity and different versions are outside this check.

## Correct an issued reward

In Reward corrections load history. Match the username, action version, approval date and receipt to the case. Use Reduce reward only for a verified mistaken credit. Enter the final total (zero for full reversal), add a reason without private information and confirm the exact deduction. A credit can be reduced once. No new credit can be created here. A failed or uncertain response requires checking history before retrying the same details.

Insufficient funds block the operation. Never edit balances or rewrite approved measurements. The member sees a separate debit and notification. Gross issuance remains historical. Net earned and future votes reflect the debit. Votes already opened are unaffected.

### Environmental discovery

Discovery settings in the Founder area are independent of catalog definitions. Submission is off initially. In an authorized isolated test, choose a daily submission limit per member (UTC), allow discovery submissions and publish. Check the new version number before leaving. A new policy affects future submissions. Keep this off on hosted systems pending photo, moderation and abuse checks.

Under Report, choose Environmental discovery. Describe the activity and attach a photo. No calculator or catalog selection is needed. Member sharing starts on and can be switched off before sending. Guest sharing starts off and requires member sharing. The choices are permission to review for publication. Submission alone publishes nothing and awards nothing. View evidence and withdraw sharing in the same section. Previously downloaded images cannot be recalled.

### Discovery photo review

Open Discovery photo review for up to 20 of the oldest consented photos awaiting a decision. Inspect the full image, including faces and identifying details. Check the permitted audience, enter a reason suitable for the contributor and confirm the photo decision. The contributor sees this reason. The decision grants no energy or reward. Use Safety to inspect reported images and hide inappropriate content. Withdrawal always overrides publication approval. A stored approval is historical and does not guarantee current visibility.

### Community assessment settings

Enable proposed estimates, information requests and private notices separately. Choose a daily per-member participation limit covering both kinds of submission. The limit uses UTC. In an active member view, open a discovery with pending energy from the Spiral. Choose **Request more information** without entering joules or **Propose energy savings** and provide a formula, measurements with units, assumptions and scientific references. The contributor can read submissions under Report → Environmental discovery. Submitted text is permanent. Avoid personal details. Only Founder energy approval can issue credits.

### Discovery energy review

Open Discovery energy review. Publish a separate reward policy first. Choose the per-discovery cap, daily and weekly limits and rounding. No reward policy is active by default. Changes to limits and rounding apply when a new decision is made. Currency conversion is fixed at submission. The quoted version and award are frozen together.

Check the original activity and proof for duplicates, including earlier catalog reports. Review estimates and questions. Copy a proposed calculation into the editor or write your own. Select additional estimates only when used as sources. Reconcile the assumptions, measurements, formula and scientific references manually. The software does not validate the science or evaluate free text. Enter the final physical joules and boundary. Read the exact reward in the confirmation before accepting. A Founder receives zero for their own activity. Decisions are final, so refresh after an uncertain response. Discovery reward adjustments are not yet supported.

Rejection or insufficient evidence leaves energy unknown. Photo review remains separate. An approved private measurement counts in totals without making its image visible.

### Publish a ready-made first action

In the Advanced action editor open **New action from template** and choose one under **Catalog actions**. Read the names, condition, photo instructions, coefficient and source. Choose **Calculate estimate**, then **Publish**. Repeat for each action you want. Choosing a template twice creates two separate actions. Daily and weekly limits are empty, so set them if needed.

### Turn an approved calculation into a catalog action

1. In Designer start a new action, choose a template or reuse an action. Choose **Create draft from approved calculation** and link the reviewed example. Only unused approvals appear.
2. Treat the displayed calculation as private. Enter a public bilingual name, measurement fields and units, named coefficients, formula, sources, photo requirements and reward limits. Use a synthetic sample. Review the boundary and check that your sample reproduces the approved joules exactly. Template defaults require independent scientific review.
3. Choose **Calculate estimate**, then **Save draft**. If saving is unavailable check the required sources, answers and sample result. Only one draft can be linked per approval. The original photo, notes and credit stay separate.
4. Review the inactive draft, enable it, preview again and publish when ready. This creates another catalog version. Check it with a regular member account.

Reward corrections also include **Open discovery**. Match the receipt, contributor, time and original reward policy before reducing a credit. The corrected amount is the amount the member should keep. An identical retry returns the same receipt. The original assessment, photo and physical savings are unchanged.

### Photo upload limit

Set the daily UTC allowance per account in Founder Studio. The default is 50 and the range is 1–1000. Successful uploads consume slots even when a report is abandoned. This setting covers both report paths. Discovery submission limits remain separate.

### Manage questions, revisions and moderation

- In **Community assessment settings**, choose whether to accept questions, estimates and notifications. A revision counts as another submission. Changing the limit does not erase earlier submissions.
- The person who shared the photo can open their report and choose **Assessments and information requests**. A question accepts one permanent reply while the photo is shared, questions are enabled and the decision is pending. Leave out names, addresses and identifying details.
- In the Spiral, open a pending photo and expand your estimate. **Revise estimate** starts from the saved measurements and formula. Submitting creates a new linked entry. The original remains available. Short IDs help compare entries. Review the latest evidence and avoid combining multiple versions as separate savings.
- In Founder energy review, expand the assessment and provide a private moderation reason. Choose **Hide from members** or **Restore for members**. Hiding a question also hides its reply. Hidden estimates cannot support a new approval. The moderation history remains available to the Founder with MFA. For completed decisions select **Moderate assessments after a decision**. Moderation never reverses a reward or removes the photograph.

### Apply a threshold in a calculation

1. In the formula editor choose **If greater than**, **If at least** or **If equal to**. The first comparison wraps the existing expression as **If true**. Review the default threshold and the zero in **If false**. Changing the comparison keeps both results.
2. Choose the measurement and threshold in the same unit. Both results must use the same output unit. The editor does not infer dimensional compatibility. Enter a source for the threshold and each coefficient.
3. Test inputs below, at and above the threshold. Both branches are evaluated for safety. A conditional cannot protect a division by zero. Set a valid input range or use another validated formula. Test the reward cap separately. Each edit requires another preview before publication.

### Check units before saving

Use the same base units on both sides of a comparison, sum, difference, minimum or maximum. Both results of a condition need compatible units. Entry units are converted to the base field unit before calculation. Do not convert a second time.

- For watts and hours, multiply the product by 3600. For watts and minutes use 60. Multiply kWh by 3600000.
- For distance in km use a named J/km coefficient. A J/item coefficient matches count. Verify the cited factor and scope yourself.
- If a valid formula is rejected, use a supported template with explicit conversions. The first check recognizes common products and ratios, not arbitrary algebraic rearrangements. Plain numeric constants and legacy implicit factors such as kilometres times a number require manual scientific review. Custom unit labels do not establish conversion accuracy.

A rejected edit leaves the prior version in place. Correct the new draft and preview again.

### Reuse a catalog reward policy

1. In Founder Studio open the action designer and **Catalog reward policy**. The most recent version loads first. Use **Previous policy** and **Next policy** to inspect earlier versions.
2. Set the maximum per approval, daily and weekly limits and rounding. Values must be positive, at most one trillion and have at most three decimal places. The daily limit must cover one maximum award, and the weekly limit must cover one day.
3. Enter sample joules. Choose **Preview policy reward** and confirm the result when saving a new version. The sample shows a single award before any previous earnings are considered. Editing a value clears the preview. If another administrator saved first, refresh and review the new version.
4. Choose **Apply to current action**. Check the locked values and policy number. Calculate an action estimate and publish the new action version when ready. Repeat for other actions as needed. **Use individual action terms** detaches the policy and keeps the displayed values for editing.
5. Saving a policy alone changes no actions. Existing submissions retain the original terms. Limits are per member and action across versions, by approval date in UTC. Weeks start Monday. Going over the allowance leaves the report pending. The Founder must still approve the evidence and confirm the exact reward. Founder self-reward stays disabled.

An open discovery uses the separate discovery reward settings. No multiplier or automatic repricing is enabled.

## Currency Policy · מדיניות המטבע

1. Sign in as Founder with MFA and open **Currency Policy** (מדיניות המטבע). Check the current rule.
2. Choose the **Reward method** (אופן התגמול). **Fixed per approved report** (קבוע לכל דיווח שאושר) pays the same for every report, for example 1. **By the energy saved** (לפי האנרגיה שנחסכה) pays by the joules per JAwL, 1,000 at the start. Use a decimal point and omit thousands separators.
3. If you wish, set the most reports a member may send in a day. It counts all actions together, from midnight to midnight UTC, which is 02:00 in Israel in winter and 03:00 in summer. Rejected reports and actions you recorded for a member do not count. Leave it empty for no limit.
4. Choose **Publish** and confirm. Refresh after an error and check the current rule before retrying. The latest 20 versions appear below.
5. The rule applies at once to new reports and open discoveries, without editing any action. Waiting reports keep the rule of the day they were sent. Balances and earlier rewards do not change, and the quantity and energy are recorded either way. The daily and weekly limits of an action are in JAwL, so with a fixed reward of 1 a daily limit of 3 means three reports of that action.

## Schedule Studio publication · תזמון פרסום

1. Sign in as Founder with MFA. Save the draft. Review the saved version, preview both languages and compare all changes, including registration settings. The entire Studio configuration publishes together. Currency Policy and action definitions are separate.
2. Under **Publication schedule**, enter the date and time in UTC. Check the version and UTC timestamp in the confirmation. If the timer is unavailable, your draft stays saved. Ask the installation administrator to check the timer.
3. **Refresh schedule** shows the latest ten entries. To change the time, cancel the pending entry and schedule the saved draft again. Cancelling retains the draft. Saving another draft, publishing immediately or restoring an older version supersedes a pending schedule.
4. Publication normally happens within a minute. A paused database can delay it until the next successful check. Refresh the site to load published changes. If blocked, check Founder access and provider settings, review the draft and schedule again. If already published, restore the prior version through History.
