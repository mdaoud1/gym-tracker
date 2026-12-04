# 03: Supabase project setup

**What to build:** The hosted Supabase project exists, the CLI on the laptop is linked to it, and the accounts the app and tests need are in place. These steps need the owner's own login and dashboard access, so an agent can't do them.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [ ] Free Supabase project created (one project for dev and prod)
- [ ] Supabase CLI installed, logged in and linked to the project from the repo
- [ ] Owner account created in the dashboard (Authentication → Users → Add user)
- [ ] Two test accounts created the same way (test user A and test user B), used only by the contract tests
- [ ] Public sign-up turned off and email confirmation turned off
- [ ] `.env.local` filled in: Supabase URL, anon (publishable) key, and test account A/B credentials. Never the service role key.
