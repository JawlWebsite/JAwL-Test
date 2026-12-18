# Configuration reference

Use [Founder Studio](ADMIN_GUIDE.md) for routine changes. This reference describes the stored format for maintainers.

| Setting | Values and effect |
|---|---|
| registration_mode | approval by default, open, invite, invite_open or closed. Individual invitations may override the approval requirement in invitation modes. |
| methods | Boolean username, email and google. Username defaults on. Optional methods require deployment-side readiness. |
| public | Title, paired Hebrew and English slogan, introduction, welcome heading, FAQ, rules and privacy text. Up to 30 ordered blocks. Text types are heading, paragraph, card, faqEntry with answer, internalLink and pageButton with target. A divider has only its type. Render as text only. |
| public.pages | Optional paired about, how, help, calculations, signin, signup and footer text. Only the first four can be link targets. A referenced target must exist. |
| public.appearance | Language he or en. Palette forest, earth or ocean. Mark spiral, leaf or sun. Optional accent matchPalette, ochre or plum. Scheme device, light or dark. Typeface sans or serif. Text size standard, largeText or extraLarge. The first option in each list is the default. |
| public.navigation | Ordered tabs with stable IDs spiral, report, wallet, governance and account. Labels require both languages, up to 30 characters each. Choose a built-in icon per tab. Account and the home tab must be visible. Legacy versions default to all five tabs and Spiral home. |
| public.navigation gallery settings | Layout spiral or grid. Spiral scale 1, 1.5 or 2. Thumbnail 44, 55 or 70 pixels, spacing 4, 8 or 16 pixels, background garden, sky or plain. Defaults are spiral, 1, 55, 8 and garden. Guest and member galleries share these defaults. |
| members | Announcement for active members only. Do not include secrets. |
| Action versions | Each independent definition specifies paired names, assumptions, accounting boundary, typed numeric fields, optional bilingual text, checkbox and dropdown questions, a JSON expression, reward rate, cap and availability. Only the latest published active version can be newly submitted. |
| Voting policies | Separate immutable versions. Initial model uses eligible linear Energy balances. Equal, square-root and earned-only models can be configured. |

The configuration export contains the Studio settings object. It excludes identities, assets, ledger, evidence, action definitions, policy tables and votes. Import requires MFA and server validation before editing. A saved draft is private. Publishing takes effect for subsequent reads. A stale expected version fails. Existing activity and old policy snapshots survive restoration. Settings unsupported by the current schema require review before republication.

The optional action guide stores category labels up to 60 characters per language and description, instructions and evidence text up to 1,000 each. Position is an integer from 0 to 9999. The icon comes from a fixed list. Matching category translations group definitions. These fields do not affect reward calculations.

The seven examples in src/energy/templates.json create ordinary independent action definitions. Only the saved expression tree and fields determine later estimates. Existing actions keep their own versions when the templates change.

New calculation operators, new field types, new storage mechanisms and external adapters require reviewed development. No setting can execute code. See TASKS.md for missing editors.

Set **Report default** on any numeric field to prefill that field when a member selects the action. Clear it to start blank. Use the field unit, range and whole-number rule. Test with a separate fictional sample and preview again before publishing. A member must submit actual values. Questions, consent and evidence remain separate.

**Reward rounding** applies to the action version, including reviewed changes to joules. Nearest rounds a half-thousandth up. Down discards fractions of 0.001 JAwL. The cap applies after rounding. The saved measurement stays in joules. Preview and publish a new version to change future submissions. Existing reports retain the previous policy.

**Entry unit** appears automatically for fields defined in hours, minutes, kilometres, joules, kilowatt-hours or watts. Enter duration in hours, minutes or seconds. Use metres for kilometres, kW for W, or Wh for kWh or J. Check the displayed formula input before calculating. Alternate entries convert to the configured unit with 15 significant digits. Ranges and whole-number requirements apply to the configured unit. Changing only the entry unit preserves the stored number. Changing a field definition still requires reviewing its formula.

Under **Required photo details**, choose any combination of visible activity, quantity and legible reading with unit. Use photo instructions to explain the shot without requesting identifying information. Members confirm each requirement for the selected file. Check it yourself during review and request clarification if unclear. The checks are declarations only. The private photo, approval and separate publication consent remain mandatory for sharing.

## Custom entry units

In the designer select the formula unit first. Check **Add a custom entry unit**. Enter both labels and the number of formula units represented by one new unit. For example, select J and name the alternative MJ in both languages. Enter 1000000. In the sample choose MJ, enter 2 and confirm the formula receives 2000000 J. Document the conversion source. If you change the formula unit, re-enter the factor.

Each field can have one alternative in addition to built-in choices. Use a distinct name up to 40 characters and a factor from 0.000000001 to 1000000000. This supports multiplication by a fixed factor. Never use a guessed energy equivalent for a non-energy measurement. The server validates the definition and the submitted quantity in formula units. It does not certify the scientific basis of a conversion. Reports retain the canonical quantity and pinned definition, without recording which display unit was selected.

## Trace a calculation

In Calculation sources record a public reference with author, date, publication and page or table. Add a coefficient, supply both names, its numeric value, unit and specific source. Choose the name in any formula selector. For example, multiply distance in km by the difference between two J/km factors for the same accounting boundary. State uncertainties and applicability in assumptions. The system validates numbers and structure. It cannot establish the scientific accuracy of a source.

Preview using a known example. Publishing creates an immutable version. Edit the value and citation together when the evidence changes. Earlier reports use their original version at approval. Remove a coefficient from every formula position before deleting it. References are plain text visible to members. Keep private information out.

**Daily JAwL limit** and **Weekly JAwL limit** are optional. Set either for each action. Limits apply separately per member. Approval counts all versions of that action since midnight UTC or Monday midnight UTC. Each submitted version keeps its configured limits. A later price or limit change cannot rewrite a pending report. A blocked approval leaves the report pending without credit. Check duplicate claims before trying again. Do not reduce measured joules just to fit an allowance.

### Reuse an action

Select a saved action in the designer and choose **Use as a new action**. This copies current edits, sample inputs, questions, citations, formula, evidence rules and limits. Save any changes you want in the original first. The new form starts with blank names and availability switched off. Name both languages, review sources and limits, and save a draft. Enable availability, calculate again and publish when ready.

Use the original action for a revision. Separate actions have independent limits and duplicate checks. Publishing two copies for the same activity may allow extra rewards.

### Browser preferences

The Founder sets the community language and display mode. Guests and members can override them at the top of the page. **Community theme** follows the published theme. **Reset language and theme** follows both published defaults again. Choices are stored for this community in this browser, shared by people using the same browser profile. They do not change Studio previews or sync across devices. When browser storage is unavailable, choices last only for the current view.

For approved discoveries use the [Designer promotion procedure](ADMIN_GUIDE.md#turn-an-approved-calculation-into-a-catalog-action). Mapping is manual. Free-text formulas never execute. Only the initial inactive draft must reproduce the original physical result.
