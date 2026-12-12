# 02: Email links open Set your password

**What to build:** Tapping an invite or reset link in an email opens the app on Set your password. The app checks the link, the user sets a password and is signed in. If the link opened in Safari (not the home-screen app), a done screen tells them to Add to Home Screen / open the installed app and sign in there with the new password. Expired or used links say so. See spec stories 2–5, 11–13, 21–22, 24 and "How email links reach the app".

**Blocked by:** 01

**Status:** done

- [x] Domain: `parseAuthLink(search)` returns `{ kind: 'invite' | 'recovery', tokenHash }` or null. Unit tested: invite, recovery, missing or empty token, unknown type, extra params, encoded values.
- [x] `AuthRepository.verifyEmailLink(kind, tokenHash)` uses token-hash verification. It returns a session, or `expired-or-used | network | unknown`. Unit tests cover the error mapping. A contract test checks that a garbage hash returns `expired-or-used`.
- [x] Supabase client has `detectSessionInUrl: false`.
- [x] On launch, a link is handled before the normal session lookup: a "checking link" state, then the form or the expired/used message. The query is removed with `history.replaceState` whether or not verification succeeded.
- [x] A link opened while signed in as someone else ends with the link's user signed in.
- [x] Invite and recovery copy on Set your password. After saving in Safari (not standalone) a done screen shows the home-screen hint and a Continue button. If already standalone, the app opens straight away.
- [x] Expired/used: recovery offers a way to ask for a new reset. Until 03 lands, this can return to sign-in. Invite says to ask the person who invited you for a new invite.
- [x] Invite and Reset Password email templates kept in the repo's Supabase folder, linking to `{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=invite|recovery`.
- [x] Owner check (own account; custom SMTP, because Supabase only allows template edits with custom SMTP): paste the Reset Password template, use "Send password recovery" from the dashboard, tap the link, set a password, sign in with it.
- [x] `tsc --noEmit` and `vitest run` pass.

## Comments

**2026-12-12:** Code done; only the owner check is left. Unit 408 passed, contract 141 passed (new: 10 domain `parseAuthLink`, 8 repository `verifyEmailLink`, 1 contract). The contract test confirms the hosted project answers a garbage hash with `otp_expired` for both `invite` and `recovery`.
- `verifyEmailLink` maps `otp_expired`, `invite_not_found` and `user_not_found` to `expired-or-used` (to the person holding the link, a withdrawn invite or deleted user reads the same as a used link).
- The link is read in `App`'s state initializer (pure) and the query removed in the mount effect, before verification. A network failure keeps the link in memory with a Retry button; reloading needs the email link again.
- Verification runs once per attempt through a ref-held promise, so StrictMode's double effect can't spend the one-time token twice and show "expired".
- While the link screen is up, session events are ignored (verifying signs in before the password is set); `onFinished` re-reads the stored session, so a link opened while signed in as someone else ends as the link's user.
- Expired recovery: "Go to sign in" for now; ticket 03 can point it at Forgot password.
- `isStandalone()` moved to `src/ui/standalone.ts` and reused by `AppShell`.
- Templates: `supabase/templates/invite.html` and `recovery.html` (subject in the top comment).

**2026-12-12:** Owner check passed on iPhone after deploying to production: the reset link opened Set your password and the new password worked. The first try opened signed in because production still ran `main` without link handling, and Supabase only allows template edits once custom SMTP is set (moved that part of 04 earlier).
