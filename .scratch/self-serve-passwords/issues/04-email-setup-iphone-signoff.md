# 04: Email setup and iPhone sign-off

**What to build:** Invites and resets reach anyone, not only the owner, and the whole flow is checked on the iPhone. The owner does the dashboard and phone steps. The agent lists them, waits, and records the results. See spec stories 1, 23, 25–26 and "Owner dashboard steps".

**Blocked by:** 02, 03

**Status:** ready-for-human

- [ ] Owner: custom SMTP set in Auth → SMTP Settings. The recommendation is Gmail SMTP with an app password (`smtp.gmail.com`, port 465, sender name "Gym Tracker"). The provider is the owner's choice.
- [ ] Owner: Invite user and Reset Password templates pasted from the repo. Site URL and Redirect URLs unchanged, sign-up still disabled.
- [ ] `HOSTING.md` log records the SMTP provider and settings (no passwords) and where the templates live.
- [ ] iPhone: invite a second email. The link opens in Safari, the password gets set and the user is signed in. Then Add to Home Screen, and sign in inside the installed app.
- [ ] iPhone: Forgot password from the installed app. The link opens in Safari, the new password gets set, then sign in with it in the installed app.
- [ ] iPhone: tapping a used link again shows the expired/used message.
- [ ] iPhone: Change password on Account keeps you signed in. Sign out, then sign in with the new password.
- [ ] iPhone: iOS offers a strong password and Keychain saves it.
- [ ] "Add user → Create new user" still works as a fallback.
