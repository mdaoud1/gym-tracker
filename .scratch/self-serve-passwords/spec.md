# Spec: Self-serve passwords (post-v1)

Status: ready-for-agent

Brief: see the brief in this folder (owner decision 2026-12-12: stay invite-only).

## Problem Statement

Right now the owner has to pick a password for each friend in the Supabase dashboard and send it to them. Nobody can change their password, and a forgotten password needs the owner too. Supabase's **Invite user** button already exists, but its email link goes nowhere useful: the app has no screen that handles it.

## Solution

One **Set your password** screen, reached three ways:

1. **Invite**: the owner presses Invite user in Supabase. The friend taps the link in the email, which opens the app in Safari on Set your password. After saving they are signed in, and the screen tells them how to add the app to the home screen and sign in there.
2. **Forgot password?**: a link on the sign-in screen. The user enters an email and the app sends a reset email. Its link opens Set your password the same way.
3. **Change password**: a row on Account, for a user who is signed in. It needs no email, so it works before SMTP is set up.

Public sign-up stays off. There is no schema change.

## User Stories

### Invite
1. As the owner, I want to invite a friend by email from the Supabase dashboard, so that I never have to choose or send a password.
2. As an invited friend, I want the invite link to open a screen that asks me to set a password, so that I can get in without asking the owner for anything.
3. As an invited friend, I want to be signed in as soon as my password is saved, so that I can start using the app straight away.
4. As an invited friend in Safari, I want to be told to use Share → Add to Home Screen and then sign in there with my new password, so that it doesn't look like a bug when the installed app asks me to sign in.
5. As an invited friend, I want a clear message if the invite link has expired or was already used, telling me to ask the owner for a new invite, so that I'm not stuck on a blank screen.

### Forgot password
6. As a user who forgot my password, I want a **Forgot password?** link on the sign-in screen, so that I can reset it myself.
7. As that user, I want to enter my email and get a reset email, so that I can prove the account is mine.
8. As that user, I want the same message whether or not the email has an account ("If that email has an account, a reset link is on its way"), so that the screen doesn't reveal who has an account.
9. As that user, I want the email field filled in from what I typed on the sign-in screen, so that I don't have to type it twice.
10. As that user, I want a clear message if I ask for another email too soon, so that I know to wait rather than keep tapping.
11. As that user, I want the reset link to work even though I asked for it from the home-screen app and the link opens in Safari, so that the iOS storage split doesn't break the reset.
12. As that user, after setting a new password in Safari, I want to be told to open the home-screen app and sign in with the new password, so that I know what to do next.
13. As that user, I want an expired or used reset link to say so and let me ask for a new one, so that I can recover on my own.

### Change password
14. As a signed-in user, I want a **Change password** row on Account, so that I can replace a password the owner gave me.
15. As that user, I want to stay signed in on this device after changing it, so that changing a password doesn't interrupt logging.
16. As that user, I want to see that the change worked and go back to Account, so that I know it's done.

### The Set your password screen
17. As a user, I want to type the new password twice, so that a typo doesn't lock me out.
18. As a user, I want to be told before saving if the two don't match or the password is too short (under 8 characters), so that I fix it without a round trip.
19. As a user, I want iOS to offer a strong password and save it to Keychain, so that I don't have to invent and remember one.
20. As a user, I want clear errors for: no connection, password rejected by the server as too weak, and new password the same as the old one, so that I know what to change.
21. As a user, I want the link's token gone from the address bar once it is used, so that a refresh doesn't try to use it again.
22. As a user who opens an invite or reset link while signed in as someone else in Safari, I want to end up signed in as the person the link is for, so that the link always does what it says.

### Owner setup
23. As the owner, I want a step-by-step list of the dashboard changes (SMTP, the two email templates, any setting), so that I can do them in one sitting.
24. As the owner, I want the email templates kept in the repo, so that I can paste them back if the dashboard is reset.
25. As the owner, I want `HOSTING.md` to record the SMTP provider and settings chosen, so that the setup can be redone later.
26. As the owner, I want "Add user → Create new user" to keep working as a fallback, so that I can still add someone if email delivery breaks.

## Implementation Decisions

### How email links reach the app
- Emails link straight to the app with a token hash, not to Supabase's verify URL: `{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=invite` (Invite template) and `...&type=recovery` (Reset Password template). On launch the app reads the link and calls `verifyOtp({ token_hash, type })`, which creates the session.
- Why: (a) it works across the PWA/Safari storage split. Asking for a reset in the installed app and opening the link in Safari would break PKCE, because the code verifier is in the PWA's storage. (b) Email link scanners that open URLs only load the page. They don't use up the one-time token. (c) The app knows which kind of link it got from `type`, without relying on Supabase auth events.
- Set the Supabase client's `detectSessionInUrl: false`, so the token-hash path is the only way a link signs anyone in.
- Once the link has been read (whether it verified or not), remove the query from the URL with `history.replaceState` so it is never reused.
- `resetPasswordForEmail(email, { redirectTo: window.location.origin })`. The template uses `{{ .SiteURL }}`, which is the production URL. Preview deployments therefore send reset links to production. That is fine, because it is the same database.

### Domain (`src/domain`, pure, tested)
- `parseAuthLink(search: string)` → `{ kind: 'invite' | 'recovery'; tokenHash: string } | null`. Returns null for a missing or empty token or an unknown type.
- `validateNewPassword(password, confirm)` → `null` or `'too-short' | 'mismatch'`. Minimum length is 8, exported as `MIN_PASSWORD_LENGTH`. Supabase's server minimum (default 6) is lower, so the app's rule always applies first. The server still owns the `weak-password` error.
- Plain types only, so both map to Swift.

### Data (`src/data`)
Extend `AuthRepository`, with each result a discriminated union like the existing ones:
- `verifyEmailLink(kind, tokenHash)` → `{ ok: true; session } | { ok: false; error: 'expired-or-used' | 'network' | 'unknown' }`. `otp_expired` and invalid-token errors map to `expired-or-used`.
- `sendPasswordReset(email)` → `ok` | `'rate-limited' | 'network' | 'unknown'`. An unknown email still returns `ok`.
- `setPassword(newPassword)` → `ok` | `'weak-password' | 'same-password' | 'not-signed-in' | 'network' | 'unknown'`. Uses `updateUser({ password })` on the current session. Other devices stay signed in. Supabase's "Secure password change" (reauthentication) setting stays off.
- The UI never calls Supabase directly, as now.

### UI (`src/ui`)
- `App` reads the link with `parseAuthLink` before the session lookup. If there is one, it shows Set your password in a "verifying link" state, calls `verifyEmailLink`, and then shows the form or the expired/used message. Otherwise the flow is the same as today.
- `SetPasswordScreen` with a `mode` of `invite | recovery | change`. The copy differs by mode. Fields: new password + confirm, `autoComplete="new-password"`. On success:
  - invite/recovery, in Safari (not standalone): a done screen with "Continue" into the app, plus the home-screen hint (story 4 / 12). Standalone is detected with `matchMedia('(display-mode: standalone)')` or `navigator.standalone`.
  - invite/recovery, already standalone: go straight into the app.
  - change: back to Account with a short confirmation.
- `ForgotPasswordScreen` is opened from the sign-in screen and takes the typed email with it. Back returns to sign-in.
- The expired/used state: for recovery, a button to Forgot password. For invite, the message "Ask the person who invited you to send a new invite".
- Account gets a Change password row above Sign out.
- The app keeps its current dark styling and the existing button and field patterns. Inputs use 16 px text, so iOS doesn't zoom.

### Owner dashboard steps (the agent lists these and waits; it does not work around them)
1. **SMTP** (Auth → SMTP Settings). Supabase's built-in sender only delivers to the project team's addresses. Resend's free tier also only sends to your own address unless you verify a domain, and the app has no custom domain. **Recommended: Gmail SMTP with an app password** (needs 2-Step Verification on): host `smtp.gmail.com`, port 465, the user is the Gmail address, sender name "Gym Tracker". The owner chooses. Record the choice in `HOSTING.md`, and never record the password.
2. **Email templates** (Auth → Email Templates). Paste the Invite user and Reset Password templates kept in the repo's Supabase folder, which use the token-hash links above.
3. Leave Site URL and Redirect URLs as they are. Confirm sign-up is still disabled.
4. Optional: raise the email rate limit (Auth → Rate Limits) if invites ever bounce off it. The default is fine for a few friends.

### Schema
- None. The existing `on insert on auth.users` trigger already creates the profile when a user is invited.

## Testing Decisions

- Test behaviour through public interfaces only, as in earlier phases.
- **Domain unit tests** (Vitest): `parseAuthLink` (invite, recovery, missing token, empty token, unknown type, extra params, encoded values) and `validateNewPassword` (too short, exactly 8, mismatch, both wrong → `too-short` first).
- **Repository unit tests** with a stubbed client, following the existing Supabase auth repository unit tests: error-code mapping for each new method (`otp_expired` → `expired-or-used`, `over_email_send_rate_limit` → `rate-limited`, `weak_password`, `same_password`, retryable fetch → `network`).
- **Contract tests** (hosted project, test account A): `setPassword` with the current password returns `same-password`. `setPassword` to a temporary password, signing in with it, then setting it back works. Always restore the password in `finally`. `sendPasswordReset` is **not** contract-tested, because it sends real email and hits the rate limit. `verifyEmailLink` with a garbage hash returns `expired-or-used`.
- **Hand checks on iPhone** (recorded as checkboxes in the ticket): invite a second email → link opens Safari → set password → signed in → Add to Home Screen → sign in in the installed app. Forgot password from the installed app → link in Safari → reset → sign in in the installed app with the new password. Tap a used link again → expired message. Change password on Account → stay signed in → sign out and back in with the new one. iOS offers a strong password, and Keychain saves it.
- Run `tsc --noEmit` and `vitest run`.

## Out of Scope

- Open sign-up, or sign-up with an allow-list (rejected in the brief).
- Magic-link or passwordless sign-in, OAuth/Sign in with Apple, MFA.
- In-app invites or user management (invites stay in the Supabase dashboard).
- Changing email address, deleting an account.
- Asking for the current password on Change password. "Sign out other devices" after a change.
- A custom domain for email sending.

## Further Notes

- Until SMTP and templates are set up, the code ships safely. Change password works right away. Invite and reset links simply don't arrive (or use the old default template, which now does nothing because `detectSessionInUrl` is off). Suggested ticket order: domain + repo → Change password → link handling + Set your password → Forgot password → owner dashboard steps + hand checks.
- iOS always opens email links in Safari, never in the installed PWA. That's why the done screen tells the user where to go next.
- Invite links expire (Supabase default 24 h, set by the OTP expiry setting). The owner can resend from the dashboard.
- The Swift app will reuse the same templates if it registers a universal link for the production URL later. Not needed now.
