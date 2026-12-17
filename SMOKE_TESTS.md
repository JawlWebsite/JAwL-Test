# Live smoke tests (write Pass/Fail and date). All NOT RUN.
Use a private browser window for test members.
1. Register member1: shows "pending". 2. Wrong password: clear message. 3. Founder without the authenticator code sees no member list.
4. Founder approves member1: member sees welcome once, not on next login.
5. Modes, each with a new name: open = active; closed = no Register tab; invite+approval = pending; invite automatic = active.
6. Codes: 1-use code fails the second time; expired fails; revoked fails; per-code "approval required" gives pending.
7. Untick username: no new username registrations; old logins work. Tick again.
8. Recovery: member creates codes; keep member logged in on window A; recover in window B. New password works, old fails, same code fails, window A reload is signed out.
9. Six quick recovery attempts: "too many attempts".
10. Founder lost-phone procedure.
11. SQL Editor: `select * from orphan_auth_users();` returns no rows.
12. Optional, if enabled: email signup, email reset, Google signup, Google linking (same member after linking).
