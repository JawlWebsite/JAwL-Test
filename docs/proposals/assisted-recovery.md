# Founder-assisted member recovery (draft; SPEC §26, owner Phase A list)
Case: member lost password AND recovery codes. No email exists.
## Flow
1. Member (signed out) submits username + free-text note + CAPTCHA. Reply is always the same ("request received"); no hint whether the username exists. Limits per IP and per username, bounded stored rows, one open request per member.
2. Founder (aal2) sees the queue. The founder verifies ownership outside the app, for example knowing the person or a pre-agreed question. The app cannot prove identity; the standard is an owner decision (see Decision).
3. Founder approves. A trusted server function (not the browser) creates a 24-hour, single-use token: 128-bit random, only its hash stored. The founder sees it once and gives it to the member through a trusted channel.
4. Member opens Recover, enters username, token and new password (CAPTCHA, rate limit). Server sets the password, revokes all sessions twice (same pattern as recover/handler.js), consumes the token, returns neutral errors.
5. Audit rows for request, approval, redemption, expiry. Member sees an in-app notice at next login. Old recovery codes are revoked; the member must create new ones.
## Rules
- Founder account is excluded (owner-only SQL path stays). Suspended or rejected members cannot be recovered. Founder never sees passwords, codes or sessions.
- Founder approval requires aal2. A token cannot be created without an approved request. Approval of an expired or already approved request fails.
- Changing a password never changes membership, balances, votes or photos.
## Tests to write first
No-enumeration (same response for unknown/known/suspended), rate limits, expired and reused token, concurrent redemption (one winner), non-founder and aal1 denial, cross-community denial, sessions revoked after redemption, failed password update leaves token usable or clearly consumed, audit contents hold no secrets.
## Decision needed
What proof of ownership will you accept? Default proposal: you personally know the member; otherwise no recovery, the member registers again and you may move history only through a separate, audited import.
