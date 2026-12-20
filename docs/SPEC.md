# JAwL – The Energy Spiral
## Complete product, architecture, administration and interoperability specification
### Version 1.0 – Master Development Specification

# PART I – VISION AND FUNDAMENTAL PRINCIPLES

## 1. Project vision

Build a completely new, independent, modular and extensible web application called JAwL.

JAwL is an environmental community platform that rewards people for documented energy-saving actions and enables them to influence the development of their community.

Its central visual identity is the Energy Spiral: a growing visual representation of the environmental actions performed by community members.

JAwL should eventually become an open ecosystem of environmental initiatives, community economies and cooperating independent communities.

The initial application combines:

- Environmental action reporting.
- Energy calculations.
- A shared visual community gallery.
- Personal accounts.
- Internal reward points.
- Personal wallets.
- Peer-to-peer JAwL transfers.
- Weighted community governance.
- Founder-controlled approval.
- Community moderation.
- Comprehensive no-code administration.
- An architecture designed for future branches and external integrations.

Initial energy reward conversion:

**1 JAwL = 1,000 joules of approved energy savings.**

For the initial release, JAwL Energy points are internal environmental reward points without monetary redemption.

Do not implement cryptocurrency trading, speculative financial features or real-money transactions in this release.

This is a fresh project. Do not depend on, modify or delete previous JAwL repositories, databases or Claude Artifacts.

The application must operate independently of Claude.

## 2. Fundamental architectural principles

The following principles are mandatory and must guide all development:

1. Modularity.
2. Maximum practical no-code administration.
3. Preservation of existing data.
4. Transparency of calculations and transactions.
5. Extensibility.
6. Interoperability with other systems.
7. Community autonomy.
8. Security and privacy.
9. Gradual evolution without rewriting the application.
10. Long-term independence of the Founder from software developers.

Do not sacrifice these principles for a quick visual prototype.

## 3. Current development scope

Fully implement:

- JAwL Energy.
- JAwL Core.
- Energy Spiral.
- User authentication.
- Membership approval.
- Action reporting and calculations.
- Personal wallets.
- JAwL transfers.
- Governance.
- Founder administration.
- No-code configuration.
- Privacy and moderation.

Prepare architectural extension points for:

- JAwL Deposit.
- Future environmental reward branches.
- Community treasury.
- External community integrations.
- Additional asset types.
- Future inter-community recognition and exchange mechanisms.

Do not implement real-money redemption, payment processing or actual external community connections in the initial release.

Clearly distinguish working features from future extension points.

# PART II – TECHNICAL ARCHITECTURE

## 4. Technology stack

Use a maintainable, modular architecture based on:

- React.
- Vite.
- TypeScript.
- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Storage.
- Supabase Edge Functions where required.
- Supabase Realtime where useful.
- GitHub.
- GitHub Pages for initial frontend deployment.
- Progressive Web App support.

Alternative technologies may be used only if clearly justified and if they improve maintainability, security or the no-code administration requirements.

Avoid unnecessary paid dependencies.

The initial deployment should be suitable for a small, low-cost community pilot.

Do not place the entire application in one HTML file.

Separate frontend, business logic, configuration, database access and authorization.

## 5. Modular system architecture

Organize the system into independent modules.

### JAwL Core

Responsible for:

- User identity.
- Membership.
- Authorization.
- Communities.
- Branch registration.
- Asset definitions.
- Transaction ledger.
- Governance interfaces.
- Notifications.
- Configuration.
- Audit logs.
- Integration interfaces.

### JAwL Energy

Responsible for:

- Environmental action definitions.
- Reporting.
- Energy calculations.
- Photo submissions.
- Review and approval.
- Energy-based JAwL issuance.
- Environmental statistics.
- Energy Spiral.

### Founder Studio

Responsible for:

- Membership management.
- Action approval.
- Content editing.
- Formula building.
- Application configuration.
- Governance settings.
- Navigation configuration.
- Branding.
- Moderation.
- Role management.
- Configuration history.

### JAwL Connect

Architectural foundation for:

- Additional internal branches.
- External communities.
- Integration adapters.
- Open APIs.
- External event processing.
- Consent-based information sharing.
- Data portability.

Implement only the foundation and appropriate configuration registry for future connections.

### Future modules

- JAwL Deposit.
- Community Treasury.
- Other environmental reward programs.
- External community integrations.

The modules must communicate through documented interfaces instead of depending on unrelated internal implementation details.

## 6. Branch and community registry

Create a registry supporting independent branches and communities.

Each branch should have:

- Stable unique identifier.
- Name.
- Description.
- Branch type.
- Status.
- Configuration.
- Supported capabilities.
- Supported reward assets.
- Applicable permissions.
- Applicable governance rules.
- Version information.

Support future branches with different rules, units and reward systems.

The initial active branch is JAwL Energy.

JAwL Deposit may exist as a disabled future branch definition, but must not appear as a working financial service.

Prepare for multiple communities with separate:

- Membership rules.
- Moderators.
- Action definitions.
- Reward policies.
- Governance rules.
- Visibility settings.
- Data-access boundaries.

Use appropriate community and branch identifiers in data models.

Design for future community isolation through database authorization.

Initially, only one JAwL community needs to operate.

## 7. Maintainable project structure

Use clear module boundaries and typed interfaces.

Suggested structure:

- core/
- auth/
- communities/
- branches/
- energy/
- spiral/
- actions/
- calculations/
- assets/
- wallet/
- ledger/
- governance/
- profiles/
- notifications/
- founder/
- configuration/
- cms/
- integrations/
- privacy/
- moderation/
- i18n/
- shared/
- tests/

The exact structure may differ, but responsibilities must remain clearly separated.

Document dependencies between modules.

Adding a new branch must not require rewriting the wallet, identity system or governance engine.

# PART III – MAXIMUM NO-CODE ADMINISTRATION

## 8. Critical requirement: Founder independence

The Founder is not a professional software developer.

The Founder must be able to manage, configure and evolve the application's supported capabilities without:

- Editing source code.
- Running SQL queries.
- Manually editing database records.
- Redeploying GitHub Pages.
- Rebuilding the frontend.

Routine changes must be performed through Founder Studio.

This requirement is central to the project's acceptance criteria.

Do not create dashboard controls that only simulate functionality.

All changes must persist in the database and affect the actual application.

## 9. Configuration engine

Implement a centralized, typed and versioned configuration system.

The Founder can configure:

- Application name.
- Logo.
- Slogan.
- Branding.
- Colors.
- Themes.
- Default language.
- Landing page.
- Welcome screen.
- Explanatory content.
- FAQ.
- Community rules.
- Navigation tabs.
- Tab names, icons and order.
- Default home screen.
- Existing feature visibility.
- Action categories.
- Action definitions.
- Reporting fields.
- Measurement units.
- Calculation formulas.
- Calculation coefficients.
- Reward rules.
- Approval workflows within supported options.
- Governance rules.
- Voting methods.
- Registration methods.
- Membership approval rules.
- Notification settings.
- Privacy options within secure boundaries.
- Spiral appearance.
- Community statistics visibility.
- Future branch availability.
- Supported external integration settings.

Configuration changes must take effect without source-code changes or frontend redeployment.

## 10. Configuration lifecycle

Support:

- Draft configurations.
- Published configurations.
- Live preview.
- Validation.
- Confirmation before significant changes.
- Configuration version history.
- Effective dates.
- Administrative audit logs.
- Rollback to previous valid configurations.
- Export of non-sensitive configurations.
- Validated configuration import.

Configuration rollback must never delete users, actions, photos, transactions or votes.

Explain clearly which settings affect future activity and which affect immediate presentation.

Protect essential security settings and administration access from accidental disabling.

## 11. Realistic no-code boundaries

The Founder must be able to configure existing capabilities without programming.

Completely new technological capabilities may still require software development.

For example:

- A new environmental action using existing calculation functions must be no-code.
- Adding a new reporting field must be no-code.
- Changing voting rules must be no-code.
- Editing the landing page must be no-code.
- Integrating a completely new external hardware device may require a new software adapter.

Clearly document these boundaries.

Never claim that arbitrary software can be created through the configuration dashboard.

# PART IV – DATA PRESERVATION AND SAFE EVOLUTION

## 12. Critical requirement: existing data must survive updates

Design the application so that future changes preserve:

- User accounts.
- User identities.
- Membership status.
- Profile information.
- Uploaded photographs.
- Privacy preferences.
- Action history.
- Original calculation inputs.
- Approved energy savings.
- Wallet balances.
- Transaction history.
- Issued JAwL.
- Governance proposals.
- Voting-power snapshots.
- Votes.
- Governance results.
- Configuration history.
- Administrative audit records.

Ordinary configuration changes must never require database recreation.

Future versions must use incremental migrations.

## 13. Database migration strategy

Use version-controlled, sequential SQL migrations.

Provide:

- Initial schema migration.
- Separate seed configuration.
- Future incremental migration structure.
- Schema version tracking.
- Compatibility checks.
- Migration testing.
- Explicit migration instructions.
- Documented recovery procedures.

Prefer additive database changes.

For structural changes, use an expand-migrate-contract approach where appropriate.

Do not:

- Drop production tables as a routine update.
- Reset the database.
- Recreate existing user accounts.
- Reset balances.
- Delete historical records to simplify an update.
- Overwrite existing configurations with default seed data.

Any potentially destructive migration must require an explicit warning and separate owner authorization.

Never silently execute destructive operations.

## 14. Historical integrity

Store historical snapshots of:

- Action definitions.
- Calculation formulas.
- Coefficients.
- Measurement units.
- Reward rules.
- Approval decisions.
- Voting methods.
- Voting eligibility.
- Voting weights.
- Proposal rules.

Changing a formula must not retroactively alter approved actions.

Changing voting rules must not alter ongoing or completed votes.

Changing reward conversion must not modify previously issued rewards.

Deactivating an action type must not delete previous submissions.

Renaming a tab or category must not affect underlying data identifiers.

Use stable internal identifiers independent of user-facing names.

## 15. Update safety and data portability

Provide:

- Pre-update validation.
- Migration dry-run or staging guidance.
- Automated regression tests.
- Data-export options.
- Non-sensitive configuration export.
- Documentation of backup and restoration procedures.
- Schema compatibility information.

Support CSV and JSON exports where appropriate.

Do not confuse configuration exports with full database backups.

Document how to preserve authentication data and stored photographs separately.

# PART V – VISUAL DESIGN AND PUBLIC EXPERIENCE

## 16. Visual identity

Default application name:

JAwL

Default slogan:

Small actions. Collective energy.

Default welcome headline:

Welcome to the JAwL world!

Use:

- Nature-inspired green and earth colors.
- Organic visual forms.
- Clean and minimal layouts.
- Light and dark themes.
- Mobile-first responsive design.
- Desktop support.
- Accessible typography and navigation.
- Hebrew RTL support.
- English LTR support.

All branding and supported presentation settings must be editable through Founder Studio.

## 17. Public landing page

The first screen should not require login.

Show the public Energy Spiral immediately.

Display:

- JAwL branding.
- Public Energy Spiral.
- Community-wide approved energy savings.
- Number of active members.
- Number of approved actions.
- Total JAwL issued.
- Join button.
- Login button.
- Language selection.
- Theme selection.
- Explanation of JAwL.
- How it works.
- Community guidelines.

Guests may browse photographs specifically approved for guest viewing.

Guests must not see contributor names, usernames, profile links, account identifiers, private images or personal information.

Use sanitized public API responses rather than simply hiding identifying information in the frontend.

Guest-visible action descriptions must not expose private information.

Guests cannot:

- Report actions.
- Upload photos.
- Earn JAwL.
- Transfer JAwL.
- Submit proposals.
- Vote.

## 18. No-code content management

Provide a Founder CMS with a structured page editor.

Editable pages include:

- Landing page.
- Welcome screen.
- About JAwL.
- How JAwL works.
- Community rules.
- FAQ.
- Privacy information.
- Registration instructions.
- Login instructions.
- Explanations of calculations and reward points.
- Help pages.
- Announcements.
- Footer.

Support content blocks:

- Headings.
- Paragraphs.
- Images.
- Buttons.
- Internal links.
- Statistics.
- Explanatory cards.
- FAQ entries.
- Dividers.
- Supported layout sections.

Allow the Founder to add, edit, remove and reorder blocks.

Provide Hebrew and English content versions.

Include mobile and desktop previews.

Use structured, sanitized content.

Never allow arbitrary executable JavaScript or unsafe HTML in the content editor.

# PART VI – AUTHENTICATION AND MEMBERSHIP

## 19. Registration methods

Support three methods from the initial release:

1. Username and password without email.
2. Email and password.
3. Google OAuth.

The Founder can enable or disable each independently.

Username-only registration must function without an email delivery service.

Email registration remains disabled until a suitable SMTP service has been configured and tested.

Google registration remains disabled until OAuth is configured.

All three registration methods require Founder membership approval by default.

Clearly distinguish authentication from membership activation.

## 20. Username-only registration

Allow permanent user accounts without requiring:

- Email address.
- Telephone number.
- Google account.

Registration fields:

- Unique username.
- Public display name.
- Password.
- Password confirmation.
- Optional reason for joining.
- Acceptance of community rules and privacy policy.

Supabase does not natively provide username-only password authentication.

Implement a secure server-side username authentication layer using Supabase Auth and trusted backend functions.

A possible approach is to use synthetic internal authentication identifiers and the Supabase Admin API.

If synthetic email identifiers are used:

- Use a reserved internal namespace.
- Do not send email to synthetic addresses.
- Do not display them as contact information.
- Do not treat them as verified real email addresses.
- Prevent collisions with real identities.
- Test compatibility with Supabase authentication.
- Keep identity mapping secure.

Use Supabase Auth for password hashing and authentication.

Never store plaintext passwords.

Never expose privileged API keys.

Implement:

- Case-insensitive unique usernames.
- Username validation.
- Rate limiting.
- Bot protection.
- Protection against account enumeration.
- Prevention of registration-approval bypass.

## 21. Email registration

Support:

- Email and password.
- Email verification.
- Password recovery.
- Correct production redirects.

Provide Custom SMTP configuration instructions.

Do not rely on Supabase's default email delivery service for public registration.

Do not disable real email verification simply to bypass email limits.

## 22. Google registration

Support Google OAuth.

Allow users to choose a public username and display name after first authentication.

Apply the same Founder membership approval process.

## 23. Identity and account linking

A user must have one stable JAwL identity.

Allow supported authentication methods to be linked securely to the same account.

Preserve:

- Wallets.
- Membership.
- Photographs.
- Action history.
- Governance identity.
- Configuration preferences.

Do not create duplicate wallets or voting identities when authentication methods change.

Prepare for future consent-based linking of identities across JAwL branches and external communities.

Never automatically link external accounts based only on matching public usernames.

## 24. Membership approval

Membership statuses:

- Pending.
- Active.
- Rejected.
- Suspended.

Default mode:

Founder-approved registration.

After registration, display a pending-approval screen.

Pending users may log in and check their status without requiring an email notification.

Pending, rejected and suspended users cannot perform active-member operations.

The Founder can:

- Approve requests.
- Reject requests.
- Suspend accounts.
- Reactivate accounts.

Configurable registration modes:

- Founder approval.
- Open registration.
- Invitation codes.
- Closed registration.

Invitation codes must be controlled, validated and optionally expiring.

Enforce membership rules on the backend.

## 25. Welcome experience

After the first successful membership activation, display:

Welcome to the JAwL world!

Subtitle:

Your energy makes a difference.

Include:

- Animated spiral.
- Membership confirmation.
- Brief introduction.
- Enter the Energy Spiral button.

Show this screen only during initial onboarding.

Do not show successful membership activation merely because authentication or email verification succeeded.

Use the correct production authentication redirect URLs.

Never redirect production users to localhost.

Handle expired links gracefully.

Remove authentication tokens from URLs after secure processing.

## 26. Password recovery

Provide a Forgot Password screen.

For username-only accounts:

- Generate high-entropy recovery codes.
- Show them privately to the user.
- Store only secure hashes.
- Support single-use recovery.
- Allow rotation and revocation.
- Revoke relevant old sessions after password resets.

For email accounts:

- Standard verified-email recovery.

Optional Founder-assisted recovery:

- Require reliable proof of account ownership.
- Use secure expiring reset credentials.
- Log administrative recovery events.
- Never reset an account solely because someone knows its username.

The Founder must never be able to view user passwords or recovery secrets.

# PART VII – THE MEMBER EXPERIENCE

## 27. Energy Spiral home screen

> **Founder-approved discovery extension (§27, 2026-12-18).** A discovery has one stable Spiral photograph. Publication can precede assessment and survive rejected or indeterminate energy. Approved energy updates that entry in place. Exclude unknown energy from totals. See [the decision](DECISIONS.md).

The Energy Spiral is the default home screen after login.

Hebrew:

ספירלת האנרגיה

English:

Energy Spiral

Display actual approved, shared photographs from all members, including the current user.

Create an expanding organic spiral or galaxy-like arrangement.

Requirements:

- Stable mixed arrangement of users' photos.
- No ranking based on wealth or popularity.
- Zooming.
- Panning.
- Touch gestures.
- Full-screen mode.
- Progressive loading.
- Optimized thumbnails.
- Efficient handling of large collections.
- Accessible alternative grid gallery.
- Optional category and date filters.

The spiral grows as approved shared actions accumulate.

The Founder can configure supported layout styles, spacing, thumbnail size, background and presentation.

Give the spiral most of the available screen space.

Keep wallet information visible but visually secondary.

## 28. Photo viewer

> **Founder-approved discovery extension (§28, 2026-12-18).** Show bilingual pending, rejected, undetermined or approved energy status where authorized. Unknown energy and rewards are never zero placeholders. Active members can assess from the photo detail view. Permit scoped scientific explanations and information requests only. Keep guest views anonymous. See [the decision](DECISIONS.md).

Clicking a photo opens an enlarged viewer.

For active members, display authorized information:

- Photo.
- Contributor display name.
- Action type.
- Description.
- Date.
- Quantity.
- Approved joules.
- JAwL earned.
- Approval status.

When authorized, the contributor name links to their public profile.

Guest views remain anonymous.

Provide content reporting.

Do not implement likes, comments or private messaging in the initial release.

## 29. Navigation

Initial member tabs:

1. Energy Spiral.
2. Report.
3. Wallet.
4. Governance.
5. My Account.

Include notifications and settings.

Add a Founder-only administration entry.

Provide an optional community statistics module.

Use a centralized navigation and module registry.

The Founder can:

- Rename tabs.
- Change their icons.
- Reorder them.
- Hide supported modules.
- Activate supported modules.
- Change the default screen.
- Preview changes.

Prepare for future branch-specific navigation.

Hiding a tab must not replace backend authorization.

# PART VIII – ENVIRONMENTAL ACTIONS AND CALCULATIONS

## 30. Action reporting

> **Founder-approved discovery extension (§30, 2026-12-18).** Offer a discovery path for active members alongside catalog reporting. A photograph and free-text description suffice. Do not require a catalog selection, formula or estimate. See [the decision](DECISIONS.md).

Provide a visual action-selection screen.

Each action opens a dynamically generated reporting form.

Possible fields:

- Action type.
- Quantity.
- Units.
- Additional variables.
- Description.
- Mandatory proof photo.
- Estimated joules saved.
- Estimated JAwL reward.
- Explicit publication consent.

All submissions initially require approval.

Users may track:

- Pending.
- Approved.
- Rejected.
- Clarification requested.

Allow users to respond to clarification requests.

## 31. Initial action definitions

Seed provisional, configurable energy-saving definitions.

Do not present these coefficients as scientifically universal.

Document assumptions and references.

### Laundry drying

Reward genuine electric dryer cycles avoided.

Do not calculate rewards according to the time laundry hangs outside.

Formula:

Energy saved = avoided dryer cycles × energy consumption per dryer cycle.

A provisional illustrative assumption of 1.4 kWh per cycle corresponds to 5,040,000 joules.

Mark this as a provisional assumption requiring review.

Allow the Founder to change the complete formula and input fields.

### Other household actions

Provisional coefficients:

- Washing in cold water: 3,240,000 J per load.
- Air-drying dishes: 2,880,000 J per load.
- Shortening hot showers: 837,000 J per minute avoided.
- LED replacement: 180,000 J per eligible bulb-hour.
- Unplugging standby devices: 18,000 J per device-hour.
- Known electricity savings: 3,600,000 J per kWh.

Provide configurable reasonable limits and evidence rules to avoid duplicate or unrealistic claims.

### Sustainable transportation

Add:

- Walking instead of driving.
- Conventional cycling instead of driving.
- Bus instead of driving.
- Train instead of driving.

Provisional operational energy coefficients per passenger-kilometer:

- Reference private car: 2,000,000 J/km.
- Walking: 0 J/km.
- Conventional bicycle: 0 J/km.
- Bus: 800,000 J/km.
- Train: 400,000 J/km.

Formula:

Energy saved = replaced car distance × (reference car coefficient − alternative coefficient).

Only reward journeys that actually replace car travel.

Exclude human metabolic energy and vehicle manufacturing energy from the initial calculations.

Document vehicle-occupancy and accounting-boundary assumptions.

### Future environmental actions

Make it easy to add:

- Composting.
- Water reuse.
- Waste reduction.
- Shared transportation.
- Additional environmental activities.

Do not assign unsupported energy coefficients.

New action types may remain drafts until the Founder approves their calculation method.

## 32. Custom action reporting

> **Founder-approved discovery extension (§32, 2026-12-18).** The additional fields below are optional for discovery, except proof and description. Sharing is opt-in. Multiple active members may independently submit proposed physical joules, formula, measurements, assumptions, scientific references and explanatory comments, or request additional information. Keep every revision and its provenance. See [the decision](DECISIONS.md).

Allow users to submit activities not listed in the action catalog.

Fields:

- Custom title.
- Description.
- Quantity.
- Unit.
- Estimated joules, if known.
- Calculation explanation, if known.
- Mandatory proof photo.
- Publication consent.

Users do not need to calculate energy savings themselves.

The Founder can establish, correct or reject the estimated savings.

Preserve original and approved values.

Allow successful custom action types to be promoted into reusable action definitions.

## 33. No-code action builder

> **Founder-approved discovery extension (§33, 2026-12-18).** Founder Studio can promote a successfully assessed discovery to a reusable draft with its formula, coefficients, units, sources and evidence rules. Map to the safe builder, validate, preview and explicitly publish without rewarding the original event again. See [the decision](DECISIONS.md).

This is a mandatory production feature.

The Founder can create and edit action definitions without writing code.

Each definition supports:

- Stable unique identifier.
- Hebrew name.
- English name.
- Category.
- Icon or image.
- Description.
- Instructions.
- Display order.
- Active status.
- Draft/published status.
- Dynamic input fields.
- Field types.
- Units.
- Default values.
- Required fields.
- Minimum and maximum values.
- Calculation variables.
- Coefficients.
- Calculation method.
- Evidence rules.
- Reward limits.
- References.
- Assumptions.
- Version.
- Effective date.

Supported field types:

- Integer.
- Decimal.
- Text.
- Dropdown.
- Checkbox.
- Unit selection.
- Duration.
- Distance.
- Quantity.

The reporting interface must be generated from these definitions.

Adding a new action must not require a frontend deployment.

## 34. Safe visual formula builder

> **Founder-approved discovery extension (§34, 2026-12-18).** Community formula text is evidence, never executable input. Validate any adopted formula through the restricted builder and backend. See [the decision](DECISIONS.md).

Provide a visual calculation builder supporting:

- Addition.
- Subtraction.
- Multiplication.
- Division.
- Parentheses.
- Named variables.
- Constants.
- Minimum and maximum functions.
- Defined conditional operations.
- Supported unit conversions.

Support calculation templates:

- Quantity × coefficient.
- Baseline minus alternative.
- Quantity × difference between alternatives.
- Power × time.
- Energy-unit conversion.
- Multi-variable calculations.
- Fixed approved reward.
- Founder-reviewed individual calculation.

Use a restricted and validated expression format or expression tree.

Never execute arbitrary JavaScript, SQL or uploaded code.

Validate formulas on the backend.

Handle:

- Missing variables.
- Division by zero.
- Invalid input types.
- Negative savings.
- Numerical overflow.
- Invalid units.
- Unreasonable input ranges.

Provide calculation previews and test inputs.

Store immutable calculation versions with approved actions.

## 35. Environmental measurements and reward accounting

> **Founder-approved discovery extension (§35, 2026-12-18).** Distinguish proposed quantities from approved physical joules. Only explicit Founder energy approval applies a versioned, approved conversion and reward policy to the original contributor. See [the decision](DECISIONS.md).

Separate physical environmental measurements from reward points.

Store measurements with:

- Metric type.
- Quantity.
- Unit.
- Accounting boundary.
- Measurement method.
- Calculation version.
- Source.
- Verification status.

Support future metrics such as:

- Joules.
- kWh.
- Kilograms of waste.
- Liters of water.
- Number of recycled containers.
- Other defined environmental quantities.

Do not automatically treat all environmental activity as energy savings.

Physical energy statistics must include only justified energy measurements.

Initial conversion:

1,000 approved joules = 1 JAwL.

Allow configurable future reward policies:

- Conversion rates.
- Per-action caps.
- Daily limits.
- Rounding.
- Defined multipliers.

Keep multipliers disabled initially.

Version all reward policies.

Preserve historical rewards.

If the reward conversion changes, clearly distinguish actual energy savings from reward-point balances.

# PART IX – FOUNDER AND APPROVAL SYSTEM

## 36. Single Founder account

Initially there must be exactly one privileged Founder account, controlled exclusively by the project owner.

Provide a secure one-time bootstrap procedure:

1. Owner creates an authenticated account.
2. Owner explicitly identifies its authenticated user UUID.
3. A privileged setup procedure grants Founder permissions.
4. The bootstrap mechanism becomes unavailable.

Never automatically promote the first registered user.

Never use a default administrator password.

Never hardcode administrator credentials.

Never authorize administration using display names or editable profile metadata.

Require MFA for sensitive Founder operations.

JAwL balances must never automatically grant administrative privileges.

The Founder may document personal environmental actions, but must not receive rewards through self-approval in the initial release.

Founder privileges alone do not create voting power.

## 37. Roles and permissions

Initial roles:

### Member

Can:

- Report actions.
- Upload proof photos.
- Manage own account.
- Receive approved rewards.
- Transfer eligible JAwL.
- Submit proposals.
- Vote according to applicable rules.

### Founder

Can:

- Approve membership.
- Approve environmental actions.
- Review photos.
- Authorize reward issuance.
- Approve proposal publication.
- Moderate content.
- Configure the application.
- Manage calculations.
- Manage governance.
- Manage future roles.

Prepare granular future permissions for:

- Action reviewers.
- Photo moderators.
- Governance moderators.
- Community administrators.
- Branch managers.
- Integration managers.

Do not activate additional privileged accounts initially.

## 38. Founder dashboard overview

Provide a desktop sidebar and mobile-friendly administration interface.

Display:

- Community energy savings.
- Total JAwL issued.
- Active members.
- Pending membership requests.
- Pending action reviews.
- Pending photo reviews.
- Pending proposals.
- Active votes.
- Moderation reports.
- Energy savings by category.
- Activity over time.
- Application version.
- Configuration version.
- Service status.
- Active branches.

Provide direct access to all Founder modules.

## 39. Membership management

Show:

- Username.
- Display name.
- Registration method.
- Membership status.
- Application date.
- Optional reason for joining.
- Relevant activity.
- Moderation history.

Allow approval, rejection, suspension and reactivation.

Do not expose passwords or recovery codes.

## 40. Action and photo approval

> **Founder-approved discovery extension (§40, 2026-12-18).** For discoveries maintain independent publication and energy decisions. The Founder may approve, reject, revise or combine assessments or supply an independent calculation. Record sources and rationale without overwriting member submissions. Publication never authorizes payment, and energy approval never authorizes publication. See [the decision](DECISIONS.md).

Each review screen displays:

- Contributor.
- Submission date.
- Enlarged photo.
- Action type.
- Reported quantities.
- Original description.
- Formula.
- Coefficients.
- Estimated energy savings.
- Expected reward.
- Publication consent.
- Duplicate-claim warnings where available.

The Founder may:

- Approve.
- Reject.
- Request clarification.
- Correct the approved energy amount.
- Add a review note.
- Independently approve or reject public photo publication.

Require a reason when overriding the calculation.

Show the exact reward before final confirmation.

Approval must be atomic and idempotent.

Never issue rewards twice for the same approved event.

After approval:

- Preserve original and approved calculations.
- Update submission status.
- Issue rewards once.
- Update wallet.
- Update environmental statistics.
- Notify the user.
- Publish the photo only when all permissions are satisfied.

Private actions may receive rewards without public photo publication.

Founder approval must not override the user's refusal to share a photo.

# PART X – ASSETS, WALLETS AND TRANSACTIONS

## 41. Multi-asset-ready wallet architecture

Although the initial release has only one active reward asset, do not design the wallet as a single hardcoded numeric balance.

Create an asset registry.

Each asset definition may include:

- Unique asset identifier.
- Name.
- Symbol.
- Issuing branch.
- Issuing community.
- Description.
- Precision.
- Transferability.
- Redemption capability.
- Governance eligibility.
- Reward policy.
- Status.
- Version.

Initial active asset:

JAwL Energy.

Initial properties:

- Issued for approved energy savings.
- Transferable between eligible members.
- Eligible for governance.
- Not redeemable for money.

Future assets may have different properties.

Do not activate monetary assets in the initial release.

## 42. Personal wallet

Display:

- Current JAwL balance.
- Personally earned JAwL.
- Personally approved energy savings.
- Pending estimated rewards.
- Incoming transfers.
- Outgoing transfers.
- Transaction history.
- Current estimated voting power.

Prepare the wallet interface to display multiple asset balances in future.

Do not combine different asset types into an unexplained financial total.

## 43. Transaction ledger

> **Founder-approved discovery extension (§43, 2026-12-18).** Use one immutable issuance identity per discovery. Serialize concurrent decisions, prevent duplicate measurement and rewards, forbid self-awards and preserve immutable assessment, approval and ledger history. See [the decision](DECISIONS.md).

Use an append-only transaction ledger.

Each transaction should identify:

- Transaction ID.
- Asset.
- Branch.
- Community.
- Transaction type.
- Source.
- Recipient or affected account.
- Amount.
- Timestamp.
- Related action or event.
- Authorization.
- Applicable policy version.

Support current transaction types:

- Approved reward issuance.
- Member transfer.
- Authorized auditable correction where necessary.

Prepare future transaction interfaces for:

- Redemption.
- Donation.
- Treasury contribution.
- Asset-specific conversion.
- External settlement references.

Do not activate unsupported financial operations.

Use precise numeric representations and transactional backend validation.

Prevent:

- Negative balances.
- Duplicate issuance.
- Duplicate transfers.
- Unauthorized minting.
- Unauthorized balance modification.
- Cross-asset balance confusion.

Do not directly edit balances through the Founder dashboard.

## 44. Transfers

Allow active members to transfer JAwL Energy points.

Provide:

- Recipient search.
- Recipient confirmation.
- Amount.
- Balance validation.
- Final confirmation.
- Transaction receipt.

Transfers must be atomic.

Transfers do not generate new environmental savings.

Future assets must be able to define whether transfers are allowed.

# PART XI – COMMUNITY GOVERNANCE

## 45. Proposals

Every active member can submit proposals regardless of balance.

Proposal fields:

- Title.
- Category.
- Description.
- Rationale.
- Author.
- Submission date.
- Status.

Lifecycle:

Draft → Submitted → Founder review → Published → Voting → Closed → Implementation review.

Only the Founder may approve proposal publication initially.

Allow clarification requests and reasoned rejection.

Display proposal status to the author.

## 46. JAwL-weighted voting

Initial model:

1 eligible JAwL Energy point = 1 unit of voting power.

Voting weight includes eligible points received through transfers.

Create an immutable voting-power snapshot at the opening of each vote.

Transfers and rewards issued afterward must not change voting weight for that proposal.

Prevent duplicate voting power.

Members with zero voting weight may submit proposals but cannot contribute weighted votes under the initial linear model.

Display:

- Personal voting weight for the proposal.
- Weighted votes for and against.
- Support percentage.
- Total eligible voting power.
- Participating voting power.
- Participation percentage.
- Number of participants.
- Voting deadline.
- Final result.

## 47. No-code governance editor

Allow the Founder to configure:

- Linear balance weighting.
- Square-root balance weighting.
- Personally earned JAwL weighting.
- Equal member voting.
- Voting duration.
- Quorum.
- Approval threshold.
- Proposal categories.
- Eligibility.
- Vote-changing rules.
- Supported proposal review requirements.

Initial suggested settings:

- Linear balance weighting.
- Seven-day voting period.
- More than 50% support.
- 20% quorum based on eligible voting power.
- Vote changes allowed until the deadline.

These defaults must be editable.

Freeze rules and snapshots for every open vote.

Changes must apply to future proposals only.

## 48. Future multi-asset governance

Design voting-power calculation as a modular policy engine.

Future voting power may include contributions from:

- JAwL Energy.
- JAwL Deposit.
- Other approved reward assets.
- Other supported community participation metrics.

Each source may have a different configurable voting coefficient.

Do not hardcode a universal equivalence between assets.

Record the applicable source weights and rule versions in voting snapshots.

The initial policy uses only JAwL Energy.

Future asset eligibility must be explicit.

## 49. Community decision implementation

Community decisions are intended for implementation following feasibility, security and administrative review.

Provide implementation statuses:

- Awaiting review.
- Planned.
- In progress.
- Implemented.
- Cannot implement, with explanation.

Never automatically execute code, SQL, financial transactions or privileged administrative changes based solely on voting results.

Prepare for future branch-specific and inter-community proposals.

# PART XII – PROFILES, PRIVACY AND COMMUNITY SAFETY

## 50. Personal account

Each member has a personal account containing:

- Username.
- Display name.
- Optional avatar.
- Membership role.
- Wallet.
- Personal approved energy savings.
- Submitted and approved action counts.
- Full personal photo gallery.
- Submission statuses.
- Founder feedback.
- Privacy settings.
- Authentication settings.
- Recovery settings.
- Notifications.
- Language.
- Theme.
- Logout.
- Account deletion request.

Users can view all their own photos, including pending, rejected, approved and private submissions.

Provide filtering and enlargement.

## 51. Public member profiles

Active members may visit public member profiles through the Energy Spiral when permission has been granted.

Profiles are strictly read-only.

Display authorized information only.

Potential fields:

- Display name.
- Avatar.
- Approved shared photographs.
- Public descriptions.
- Optional personal energy statistics.
- Optional wallet balance.

Wallet-balance publication must be disabled by default.

Guests cannot see contributor identities or profile links.

## 52. Privacy controls

> **Founder-approved discovery extension (§52, 2026-12-18).** For discovery, approval of the action for publication is a content decision independent of energy verification. Require Founder publication approval plus contributor consent and separate guest consent as applicable. Maintain withdrawal and all private photo safeguards. See [the decision](DECISIONS.md).

Default to private information and no automatic photo publication.

Provide independent controls for:

- Profile visibility.
- Individual photo sharing with members.
- Additional guest viewing consent.
- Display of environmental statistics.
- Display of wallet balances.

Photo publication requires:

- Approved action.
- Founder publication approval.
- User publication consent.
- Guest-specific consent when applicable.

Allow users to withdraw consent.

Withdrawal must remove the photo from relevant community views and prevent unauthorized future access.

Do not automatically remove previously earned rewards merely because publication consent was withdrawn.

Use private storage buckets and appropriately authorized image delivery.

Use short-lived access URLs where appropriate.

Do not cache private photographs in public service-worker caches.

Explain that previously downloaded copies cannot be remotely erased.

Strip unnecessary EXIF and GPS information.

## 53. Notifications

> **Founder-approved discovery extension (§53, 2026-12-18).** Provide configurable discovery decision, assessment and information-request notices. Respect permissions and avoid private data in notifications. See [the decision](DECISIONS.md).

Implement in-app notifications for:

- Membership decisions.
- Action approval.
- Rejection.
- Clarification requests.
- JAwL issuance.
- Incoming transfers.
- Proposal decisions.
- New voting opportunities.
- Voting results.
- Announcements.
- Security notices.

Support read/unread status.

Notifications must function without email.

## 54. Moderation

> **Founder-approved discovery extension (§54, 2026-12-18).** Expose no-code Founder controls for discovery moderation, participant permissions and community assessment settings. No setting may grant assessors issuance, balance editing or approval powers. See [the decision](DECISIONS.md).

Provide reporting and moderation tools for:

- Inappropriate photos.
- Fraudulent claims.
- Duplicate submissions.
- Misleading descriptions.
- Abusive proposals.
- Suspicious account activity.

The Founder can:

- Hide content.
- Reject publication.
- Request clarification.
- Suspend accounts.
- Record moderation decisions.

Do not delete financial-style transaction history to correct errors.

Use separately authorized, auditable correction entries.

# PART XIII – FUTURE JAWL DEPOSIT BRANCH

## 55. Future bottle-deposit concept

JAwL Deposit is a planned separate branch.

Do not implement it as an active real-money service in the current release.

Prepare the architecture so that it can later connect to JAwL Core without rebuilding the existing Energy application.

The proposed future model is based on eligible beverage containers collected at designated collection points.

Illustrative deposit allocation:

- Actual deposit received: NIS 0.30 per eligible container.
- Personal redemption entitlement: NIS 0.10.
- Community treasury contribution: NIS 0.20.

These amounts must be configurable in the future Deposit module.

Do not hardcode them into the Energy application.

## 56. Future deposit verification

The future branch may include:

- Collection-point registry.
- QR codes.
- Bottle deposit submissions.
- Quantity reports.
- Proof photographs.
- Unique deposit identifiers.
- Physical verification.
- Supermarket return receipts.
- Verified deposit revenue.
- Administrative approval.

Do not treat a photograph or QR scan alone as proof of actual receipt.

Issuance of redeemable entitlements must be backed by verified funds.

## 57. Future deposit asset

Prepare support for an independent asset or entitlement type, tentatively named JAwL Deposit or JAwL-D.

Its characteristics may include:

- Bottle-deposit origin.
- Configurable voting weight.
- Personal monetary redemption rights.
- Separate balance.
- Verified funding source.
- Non-transferability during the initial Deposit pilot.

Do not allow ordinary JAwL Energy points to become redeemable money.

Do not assume a bottle represents any particular quantity of physically saved joules.

Environmental measurements, financial entitlements and governance weight must remain separate.

## 58. Future redemption, retention and donation

Design future transaction extension points supporting three choices:

### Retain

The user retains their verified Deposit entitlement.

The corresponding voting weight remains eligible under the future governance policy.

### Redeem

The user receives the applicable monetary amount.

The redeemed entitlement is extinguished.

Its associated voting weight is removed from future voting snapshots.

Previously opened votes retain their frozen rules and snapshots.

### Donate

The user voluntarily and permanently relinquishes all or part of their personal monetary entitlement in favor of the JAwL community treasury.

The donated amount becomes available to the community according to treasury rules.

The proposed default is that the donor retains the corresponding governance weight without retaining the monetary redemption right.

Represent the remaining voting rights separately from redeemable entitlements.

Do not issue duplicate voting units.

Support future partial donations.

The donation must be explicit, confirmed and auditable.

Do not describe donations as tax-deductible unless legally established.

## 59. Future treasury architecture

Prepare extension points for a community treasury that distinguishes:

- Verified income.
- Personal redemption liabilities.
- Reserved funds.
- Available community funds.
- Donations.
- Expenses.
- Receipts.
- Approved budget proposals.

The same money cannot simultaneously count as freely available community funds and as reserved funds owed to members.

Require full backing of outstanding redemption liabilities before future real-money operations.

Treasury functionality must remain inactive in the initial Energy release.

Future real-money implementation requires appropriate legal, regulatory, accounting and operational review.

Do not implement payment processing or real-money balances now.

# PART XIV – OPEN ECOSYSTEM AND INTEROPERABILITY

## 60. Fundamental requirement: interoperability

JAwL must be designed to cooperate with independent external communities and systems.

External communities may have:

- Different currencies.
- Different reward units.
- Different environmental metrics.
- Different governance models.
- Different membership policies.
- Different technical platforms.
- Different levels of centralization.

Do not require external communities to adopt the JAwL data model internally.

Use documented adapters and shared interface contracts.

Preserve community autonomy.

## 61. Example external community

Lira Shapira in Tel Aviv is an example of a potentially relevant independent community initiative.

Treat it as an illustrative future partner, not an existing integration.

Do not assume that:

- A partnership already exists.
- A public API exists.
- Its current technical infrastructure is known.
- A conversion rate exists between its currency and JAwL.
- Its members have consented to share data.

Actual integration requires separate verification and agreement.

## 62. Integration levels

Design support for multiple independent levels of cooperation.

### Level 1 – Community discovery

- Partner-community directory.
- Descriptions.
- Links.
- Shared initiatives.

### Level 2 – Information sharing

- Approved environmental statistics.
- Aggregated community data.
- Public reports.

### Level 3 – Verified activity recognition

- Recognition of external environmental events.
- External verification records.
- Source attribution.
- User consent.
- Duplicate-event prevention.

### Level 4 – Future value exchange

- Explicitly agreed conversion rules.
- Asset-specific settlement.
- Auditable exchange records.
- Community-specific authorization.

Level 4 is future scope only.

Do not implement external asset exchanges in the initial release.

## 63. Open API

Provide a documented, versioned integration API foundation.

Use appropriate open standards such as:

- HTTPS.
- REST where appropriate.
- JSON.
- OpenAPI documentation.
- Standard timestamps.
- Stable unique identifiers.
- Explicit versioning.
- Standard error responses.

The API must have well-defined authentication and authorization.

Do not expose direct unrestricted database access.

Prepare supported interfaces for:

- Branch registration.
- Community metadata.
- Authorized environmental event ingestion.
- Verified action lookup.
- Aggregated statistics.
- Supported asset metadata.
- Integration status.
- Authorized data export.

Only enable endpoints required for the current release.

Future endpoints may be specified as interface contracts or disabled extension points.

## 64. Event-driven integration

Prepare an event system for important domain events.

Examples:

- Membership approved.
- Action submitted.
- Action approved.
- Photo publication approved.
- Photo consent withdrawn.
- Reward issued.
- Transfer completed.
- Proposal published.
- Vote closed.
- Configuration published.

Future events:

- External action recognized.
- Deposit verified.
- Redemption completed.
- Donation completed.
- Treasury contribution recorded.

Use versioned event schemas.

Events should include:

- Event ID.
- Event type.
- Schema version.
- Timestamp.
- Source system.
- Community ID.
- Branch ID.
- Relevant entity ID.
- Correlation ID.
- Idempotency identifier.
- Authorized payload.

Do not include private personal information unnecessarily.

Prepare secure event delivery, retries and duplicate-event prevention.

Use an outbox pattern or equivalent reliable approach where appropriate.

Avoid unnecessary infrastructure complexity in the initial release.

## 65. External activity provenance

Every recognized external action should retain:

- Original source system.
- Original event identifier.
- Issuing community.
- Verification authority.
- Original measurement.
- Original unit.
- Measurement method.
- Verification status.
- Relevant timestamps.
- Applicable recognition policy.
- User consent.

Do not discard provenance when transforming external data.

Prevent accidental duplicate reward issuance for the same event.

Explicitly distinguish permitted cross-community recognition from fraudulent duplicate claims.

## 66. Integration adapters

Create a documented adapter interface.

Future adapters may support:

- External community platforms.
- Community currencies.
- Environmental activity registries.
- Authorized data imports.
- External verification systems.
- Future JAwL branches.

Adapters may translate external data formats into shared JAwL interface contracts.

Each adapter must be isolated from unrelated core business logic.

Adding an adapter should not require rewriting the wallet, governance system or identity system.

New adapters may require software development.

Once a supported adapter exists, its ordinary settings should be manageable through Founder Studio.

## 67. Trust and permissions between communities

Prepare a future trust-policy model defining:

- Which communities are recognized.
- Which external systems are authorized.
- Which activities may be accepted.
- Which verification authorities are trusted.
- Which data may be shared.
- Which permissions apply.
- Which recognition policies apply.
- Whether cooperation can be suspended.

Do not automatically trust external claims.

Do not automatically award JAwL based on an external event without an approved recognition policy.

Provide a way to revoke integrations.

Revocation must prevent future unauthorized access without deleting legitimate historical records.

## 68. Identity linking and user consent

Prepare for consent-based linking of a JAwL account with an external community identity.

Require proof of ownership of both identities.

Do not match accounts using names alone.

Maintain separate external identity references.

Allow users to revoke future information sharing where applicable.

Use minimal necessary data.

Do not share email addresses, private photos, balances or personal information unless explicitly authorized and necessary.

## 69. Future value recognition and conversion rules

Do not assume equivalence between:

- Joules.
- Kilograms of compost.
- Liters of water.
- Bottle deposits.
- Local community currencies.
- Monetary values.
- Voting power.

Prepare a versioned recognition and conversion policy interface.

Any future rule must specify:

- Source asset or metric.
- Destination asset or metric.
- Applicable communities.
- Conversion method.
- Limits.
- Effective dates.
- Approval authority.
- Policy version.
- Settlement requirements, if applicable.

No automatic currency exchange in the initial release.

## 70. JAwL Connect administration

Prepare a Founder administration section for future integrations.

Display:

- Active internal branches.
- Planned branches.
- Available integration types.
- Connected external communities when applicable.
- Connection status.
- Supported permissions.
- Integration documentation.

Provide architectural support for future:

- Partner registry.
- API-client management.
- Adapter settings.
- Trust policies.
- Data-sharing rules.
- Integration audit logs.
- Connection suspension.

Do not show fake functioning connections.

Secret credentials must remain in secure server-side storage.

Do not expose integration secrets through frontend configuration exports.

# PART XV – ADDITIONAL FOUNDER STUDIO FEATURES

## 71. Branding and appearance editor

Allow editing:

- Application name.
- Logo.
- Slogan.
- Main colors.
- Accent colors.
- Supported typography.
- Light and dark appearance.
- Welcome imagery.
- Spiral backgrounds.
- Supported spiral layouts.
- Default language.
- Supported icons.

Provide previews and reset-to-default functionality.

Validate accessibility and readability.

## 72. Reports and statistics

Provide:

- Energy savings by action.
- Energy savings by category.
- Savings over time.
- Community growth.
- Reward issuance.
- Transfers.
- Approval rates.
- Governance participation.
- Proposal results.
- Calculation history.
- Configuration history.

Prepare for branch-specific statistics and multiple environmental metrics.

Never count transfers as new environmental savings.

Never sum incompatible physical units into one meaningless environmental total.

Provide authorized CSV and JSON exports.

## 73. Administrative audit logs

Record privileged operations with:

- Acting administrator.
- Timestamp.
- Operation.
- Affected entity.
- Relevant previous value.
- Relevant new value.
- Reason where appropriate.
- Configuration or policy version.

Log:

- Membership decisions.
- Action approvals.
- Reward issuance.
- Formula changes.
- Governance changes.
- Privacy moderation.
- Role changes.
- Configuration publishing.
- Rollbacks.
- Future integration changes.

Audit logs must not contain passwords, authentication tokens, private recovery secrets or privileged API keys.

# PART XVI – SECURITY

## 74. Backend authorization

Treat every browser client as untrusted.

Use:

- Supabase Row Level Security.
- Secure backend functions.
- Explicit permissions.
- Database constraints.
- Transactional validation.
- Rate limiting.
- Input validation.
- Appropriate storage policies.

Never rely only on hidden frontend buttons for authorization.

Review all security-definer functions carefully.

Prevent privilege escalation and unauthorized direct database writes.

## 75. Required security protections

> **Founder-approved discovery extension (§75, 2026-12-18).** Enforce discovery authorization on the server including live sessions, active membership, community scope, Founder MFA, proof access, withdrawal, tamper resistance, abuse controls and race-safe issuance. See [the decision](DECISIONS.md).

Explicitly prevent:

- Self-assigned Founder privileges.
- Unauthorized membership activation.
- Self-minting.
- Founder self-reward.
- Duplicate rewards.
- Ledger manipulation.
- Negative balances.
- Unauthorized transfers.
- Unauthorized profile editing.
- Access to private photos.
- Guest access to user identities.
- Unauthorized proposal publication.
- Duplicate voting.
- Voting snapshot manipulation.
- Unauthorized configuration changes.
- Formula injection.
- Executable CMS content.
- SQL injection.
- Cross-community data leakage.
- Unauthorized external event ingestion.
- Replay of external events.
- Unauthorized asset creation.
- Future cross-asset balance confusion.

Use appropriate upload limits, image validation and abuse controls.

## 76. Credentials and secrets

Never expose:

- Supabase service-role keys.
- Supabase secret keys.
- OAuth client secrets.
- Founder passwords.
- Recovery secrets.
- External integration credentials.

Do not include secrets in GitHub repositories.

Only public frontend configuration may be exposed.

Use trusted backend secret storage.

Document secure credential rotation.

# PART XVII – TESTING AND ACCEPTANCE CRITERIA

## 77. Mandatory no-code acceptance tests

> **Founder-approved discovery extension (§77, 2026-12-18).** In Hebrew RTL and English LTR configure discovery permissions, moderation and notices. Promote an approved assessment and verify its reusable catalog draft without code. See [the decision](DECISIONS.md).

Demonstrate these scenarios using Founder Studio only, without changing code, running SQL or redeploying the frontend.

1. Change landing-page text and publish it.
2. Change the welcome message.
3. Change the logo and colors.
4. Rename and reorder navigation tabs.
5. Hide and reactivate a supported module.
6. Change a reporting field and measurement unit.
7. Change an energy coefficient.
8. Create an entirely new action type.
9. Create a multi-variable formula.
10. Test and publish that formula.
11. Change a reward conversion policy.
12. Change voting rules.
13. Change registration rules.
14. Publish a bilingual FAQ.
15. Change the spiral appearance.
16. Restore a previous valid configuration.
17. Verify that an ordinary member cannot alter protected settings.

Every control must perform real persistent operations.

Visual demonstrations alone do not satisfy these tests.

## 78. Mandatory data-preservation tests

> **Founder-approved discovery extension (§78, 2026-12-18).** Preserve discovery photos, original submissions, assessment revisions, decisions, policy snapshots and ledger entries across upgrade, restore and retries. See [the decision](DECISIONS.md).

Create test users, actions, photographs, balances, transfers and votes.

Then:

- Rename action definitions.
- Deactivate an action.
- Change its formula.
- Change reward coefficients.
- Reorder navigation.
- Change the voting model.
- Change registration settings.
- Publish new branding.
- Roll back a configuration.
- Apply a representative additive database migration.

Verify that existing:

- User accounts remain valid.
- Photos remain accessible to authorized users.
- Approved actions remain unchanged.
- Wallet balances remain correct.
- Transactions remain intact.
- Open voting snapshots remain unchanged.
- Historical votes remain correct.
- Audit records remain intact.

These are mandatory acceptance tests.

## 79. Mandatory extensibility tests

> **Founder-approved discovery extension (§79, 2026-12-18).** Prove that adding discovery leaves the catalog, wallet, governance and existing photo permissions compatible. See [the decision](DECISIONS.md).

Demonstrate that the architecture can support an additional mock branch without rewriting JAwL Core.

Use test fixtures, not active real-money functionality.

Test:

- Registering a mock branch.
- Defining a second mock asset.
- Maintaining separate asset balances.
- Applying different transfer rules.
- Applying configurable voting weights.
- Keeping non-energy metrics out of energy statistics.
- Recording asset provenance.

Demonstrate a mock external integration adapter using synthetic data.

Test:

- External event validation.
- Source attribution.
- Duplicate-event prevention.
- Authorization.
- Community boundaries.
- Integration revocation.

Do not enable the mock branch or integration in production.

## 80. Functional testing

> **Founder-approved discovery extension (§80, 2026-12-18).** Test discovery database integrity, direct authorization, concurrent issuance, multiple assessments, publication before measurement, withdrawal, anonymous guest output, unchanged photo identity, browser flows in both directions and catalog regressions. See [the decision](DECISIONS.md).

Test:

- Guest browsing.
- Guest privacy.
- Username-only registration without email.
- Optional verified-email registration.
- Optional Google OAuth.
- Membership approval.
- Founder MFA and permissions.
- Password recovery without email.
- First-time onboarding.
- Action submission.
- Mandatory photo evidence.
- Dynamic forms.
- Energy calculations.
- Custom actions.
- Clarification.
- Approval.
- Duplicate issuance prevention.
- Photo consent.
- Founder self-reward prohibition.
- Wallet transfers.
- Public profiles.
- Private galleries.
- Consent withdrawal.
- Proposal approval.
- Weighted voting.
- Immutable voting snapshots.
- Notifications.
- Mobile responsiveness.
- PWA installation.
- Unauthorized-access attempts.

Separate local demonstration data from production data.

Clearly identify every untested external integration or live service.

# PART XVIII – DEPLOYMENT AND DELIVERY

## 81. Project deliverables

Provide a complete downloadable ZIP archive containing:

- Modular frontend source code.
- Supabase SQL migrations.
- Supabase Edge Functions.
- Database functions.
- RLS policies.
- Storage policies.
- Default configuration.
- Initial action definitions.
- Translation files.
- GitHub Pages deployment workflow.
- PWA manifest.
- Service worker.
- Configuration examples without secrets.
- Automated tests.
- Integration interface definitions.
- Mock integration fixtures.
- Documentation.

Do not return only a visual Claude Artifact.

Provide the actual source files necessary to deploy an independent application.

## 82. Required documentation

Include:

README.md

SETUP.md

ARCHITECTURE.md

ADMIN_GUIDE.md

TESTING.md

SECURITY.md

DATA_MODEL.md

MIGRATIONS.md

CONFIGURATION_GUIDE.md

API.md

INTEGRATION_GUIDE.md

FUTURE_BRANCHES.md

FUTURE_DEVELOPMENT.md

Documentation must explain the difference between implemented functionality and future architectural preparation.

## 83. Beginner-friendly setup

Provide detailed step-by-step instructions for:

1. Creating a new Supabase project.
2. Installing the initial schema.
3. Deploying required Edge Functions.
4. Configuring server-side secrets.
5. Enabling username-only registration.
6. Creating the Founder account.
7. Assigning the unique Founder role.
8. Enabling Founder MFA.
9. Creating a new GitHub repository.
10. Deploying the frontend.
11. Configuring the correct production URL.
12. Configuring authentication redirects.
13. Enabling optional email registration.
14. Enabling optional Google OAuth.
15. Testing multiple accounts.
16. Operating Founder Studio.
17. Installing future incremental updates.

Do not reuse previous JAwL project credentials or URLs.

Make setup achievable by a non-programmer following clear instructions.

After initial setup, ordinary administration must not require command-line tools or SQL.

## 84. Implementation phases

Use a staged implementation approach.

### Phase A – Core foundation

- Database.
- Identity.
- Authentication.
- Membership.
- Founder account.
- Permissions.
- Configuration architecture.
- Community and branch registry.
- Asset registry.

### Phase B – No-code foundation

- Configuration lifecycle.
- CMS.
- Navigation registry.
- Action builder.
- Dynamic forms.
- Formula engine.
- Configuration versioning.

### Phase C – JAwL Energy

- Environmental actions.
- Photo submission.
- Approval.
- Calculations.
- Reward issuance.
- Ledger.
- Wallet.
- Transfers.

### Phase D – Community experience

- Energy Spiral.
- Public landing page.
- Profiles.
- Privacy.
- Notifications.
- Responsive design.

### Phase E – Governance

- Proposals.
- Founder moderation.
- Weighted voting.
- Snapshots.
- Governance configuration.
- Implementation tracking.

### Phase F – Administration and interoperability foundation

- Complete Founder Studio.
- Integration interfaces.
- Event contracts.
- Future branch extension points.
- Data portability.
- Audit logs.

### Phase G – Validation and deployment

- Automated tests.
- Security tests.
- Data-preservation tests.
- No-code acceptance tests.
- Extensibility tests.
- Deployment package.
- Documentation.

If implementation requires multiple sessions, maintain a consistent repository structure and an explicit progress checklist.

Do not silently omit requirements.

Prioritize a secure, functional and maintainable application over unnecessary complexity.

Do not build future financial modules at the expense of the working Energy application.

## 85. Final delivery report

Provide:

- Architecture overview.
- Feature completion checklist.
- No-code functionality checklist.
- Security checklist.
- Test results.
- Data-preservation test results.
- Extensibility test results.
- Deployment instructions.
- Founder user guide.
- Known limitations.
- Untested integrations.
- Future extension points.
- Features requiring additional development.

Do not claim production deployment unless it actually occurred.

Do not claim live Supabase integration works unless it has been tested.

Do not claim that an external community is connected when it is not.

# FINAL SUCCESS CRITERIA

JAwL is successful when:

1. People can join without requiring a Claude account.
2. People can register with a username and password without email.
3. The Founder can control membership and reward issuance.
4. The Energy Spiral is a beautiful, functional community experience.
5. Environmental savings and reward calculations are transparent.
6. Members can participate in weighted governance.
7. The Founder can independently edit supported application capabilities through Founder Studio.
8. Routine changes do not require source-code editing.
9. Configuration changes preserve existing data.
10. Future database updates use safe incremental migrations.
11. New environmental actions can be created without programming.
12. Additional branches can connect without rewriting the core system.
13. Future Deposit entitlements, donations and treasury contributions can be integrated without making ordinary Energy points redeemable.
14. Independent external communities can be connected through documented interfaces and consent-based cooperation.
15. Each community can retain its own identity, rules, measurements and governance.

Build JAwL not as a closed, finished application, but as a living, configurable, secure and open environmental community ecosystem.

**Welcome to the JAwL world!**

### Founder-approved walkthrough addendum · 2026-12-20

For §§30–35 and the member, wallet, privacy and Founder management workflows, apply the approved operational dashboard, recipient discovery, individually granted catalog automation and new-report sharing requirements in [the walkthrough decisions](DECISIONS.md#founder-walkthrough-decisions--2026-12-20--approved-awaiting-implementation). These additions preserve historical choices, rewards, approval records and voting weights. The original 85 sections remain in full.
