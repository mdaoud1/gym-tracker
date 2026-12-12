# 03: Forgot password? on sign-in

**What to build:** The sign-in screen has a Forgot password? link. It opens a screen with the email field already filled in from sign-in. Sending a reset always shows "If that email has an account, a reset link is on its way". If the user asks again too soon, they're told to wait. The emailed link lands on the Set your password screen from 02. See spec stories 6–10, 13.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `AuthRepository.sendPasswordReset(email)` returns ok (also for unknown emails) or `rate-limited | network | unknown`. Unit tests with a stubbed client cover the mapping. No contract test, because it sends real email.
- [ ] Forgot password screen: email field filled in from sign-in, send button with busy state, neutral success message, errors in plain words, Back returns to sign-in.
- [ ] The expired/used recovery state from 02 now leads to this screen.
- [ ] `tsc --noEmit` and `vitest run` pass.
