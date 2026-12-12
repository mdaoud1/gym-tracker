# 02: Email links open Set your password

**What to build:** Tapping an invite or reset link in an email opens the app on Set your password. The app checks the link, the user sets a password and is signed in. If the link opened in Safari (not the home-screen app), a done screen tells them to Add to Home Screen / open the installed app and sign in there with the new password. Expired or used links say so. See spec stories 2–5, 11–13, 21–22, 24 and "How email links reach the app".

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Domain: `parseAuthLink(search)` returns `{ kind: 'invite' | 'recovery', tokenHash }` or null. Unit tested: invite, recovery, missing or empty token, unknown type, extra params, encoded values.
- [ ] `AuthRepository.verifyEmailLink(kind, tokenHash)` uses token-hash verification. It returns a session, or `expired-or-used | network | unknown`. Unit tests cover the error mapping. A contract test checks that a garbage hash returns `expired-or-used`.
- [ ] Supabase client has `detectSessionInUrl: false`.
- [ ] On launch, a link is handled before the normal session lookup: a "checking link" state, then the form or the expired/used message. The query is removed with `history.replaceState` whether or not verification succeeded.
- [ ] A link opened while signed in as someone else ends with the link's user signed in.
- [ ] Invite and recovery copy on Set your password. After saving in Safari (not standalone) a done screen shows the home-screen hint and a Continue button. If already standalone, the app opens straight away.
- [ ] Expired/used: recovery offers a way to ask for a new reset. Until 03 lands, this can return to sign-in. Invite says to ask the person who invited you for a new invite.
- [ ] Invite and Reset Password email templates kept in the repo's Supabase folder, linking to `{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=invite|recovery`.
- [ ] Owner check (own account, built-in sender): paste the Reset Password template, use "Send password recovery" from the dashboard, tap the link, set a password, sign in with it.
- [ ] `tsc --noEmit` and `vitest run` pass.
