# Self-serve passwords (post-v1) — brief for /to-spec

**Status:** specced → `spec.md`

Decided by the owner on 2026-12-12 (option 1 of two):

- Stay invite-only. Public sign-up stays off; the owner invites people with Supabase's **Invite user** button.
- The invite email link opens the app (Safari) on a **Set your password** screen; after setting it the user is signed in, then installs to the home screen and signs in there (the installed PWA has separate storage from Safari).
- Same screen reused for **Forgot password?** on the sign-in screen (reset email) and **Change password** on Account.
- No schema change expected.

Rejected: open sign-up (option 2), even with an allow-list of emails.

Known gotchas to cover in the spec:
- Supabase's built-in email sender is rate-limited and, as far as known, only delivers to members of the owner's Supabase team. Invites and resets to friends likely need custom SMTP (e.g. Resend free tier) set in Auth → SMTP Settings. Owner dashboard step.
- Email templates/redirects must land on the production URL (`https://gym-tracker-ruddy-tau.vercel.app`), already in Redirect URLs.
- Until then, friends can be created with "Add user → Create new user" + a password the owner shares.
