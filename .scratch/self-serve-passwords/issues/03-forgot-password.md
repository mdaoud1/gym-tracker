# 03: Forgot password? on sign-in

**What to build:** The sign-in screen has a Forgot password? link. It opens a screen with the email field already filled in from sign-in. Sending a reset always shows "If that email has an account, a reset link is on its way". If the user asks again too soon, they're told to wait. The emailed link lands on the Set your password screen from 02. See spec stories 6–10, 13.

**Blocked by:** 02

**Status:** done

- [x] `AuthRepository.sendPasswordReset(email)` returns ok (also for unknown emails) or `rate-limited | network | unknown`. Unit tests with a stubbed client cover the mapping. No contract test, because it sends real email.
- [x] Forgot password screen: email field filled in from sign-in, send button with busy state, neutral success message, errors in plain words, Back returns to sign-in.
- [x] The expired/used recovery state from 02 now leads to this screen.
- [x] `tsc --noEmit` and `vitest run` pass.

## Comments

**2026-12-12:** Done. Unit 414 passed (34 files; new: 6 repository `sendPasswordReset`), auth contract 7 passed (unchanged; `sendPasswordReset` is not contract-tested).
- Rate-limit codes checked in the installed auth-js 2.120.0: `over_email_send_rate_limit` (this email asked too recently, or the project's hourly email cap) and `over_request_rate_limit` (per-IP). Both, and any bare 429, map to `rate-limited`. GoTrue answers 200 for an unknown email, so no mapping is needed for "ok for unknown emails".
- `redirectTo` comes in through `createSupabaseAuthRepository(client, { passwordResetRedirectTo })`; `src/data/index.ts` (composition root) passes `window.location.origin`. Unset (contract clients) means the project's Site URL.
- App holds the signed-out screen (`sign-in` | `forgot-password`) and the email typed so far, so it carries both ways (Back keeps what was typed on Forgot password). It resets to a blank sign-in once someone is signed in, so a later sign-out never opens on Forgot password.
- Expired/used recovery link: button "Send a new reset email" opens Forgot password (email empty: the link's email isn't known). If the device still has a session from someone else, that session wins, as before.
- Success message stays until the email is edited or sent again; native `required`/`type=email` validation like sign-in.
- Hand check (ticket 04): Forgot password from the installed app, reset link in Safari, sign in with the new password.
