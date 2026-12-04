# 04: Sign in / sign out

**What to build:** When signed out, I see only a sign-in screen. I sign in with email and password and land on a placeholder home that shows my email and a sign-out button. Closing and reopening the home-screen app keeps me signed in. Behind it, my profile is created automatically and only I can see it. This ticket also sets up the database contract test suite that later schema tickets add to.

**Blocked by:** 01 (Scaffold app runnable on iPhone), 03 (Supabase project setup)

**Status:** done

- [x] Migration adds `profiles` (id = auth user id), a trigger that creates the row when an auth user is created (and a backfill for accounts that already exist), and RLS: users read and update only their own row
- [x] Migration applied with `supabase db push`; TypeScript database types generated from the schema and used by the data layer
- [x] Data layer exposes an auth repository interface (sign in → session or typed error, sign out, current session, subscribe to session changes) with a Supabase implementation; the UI never imports the Supabase client
- [x] Sign-in screen shows a loading state while submitting and a clear error for wrong credentials; there is no sign-up screen
- [x] Session persists across app restarts; sign-out returns to the sign-in screen
- [x] Contract test suite runs in Vitest against the hosted project, signed in as test users A and B from `.env.local`; it only creates rows owned by the test accounts and cleans them up
- [x] Contract tests: each test account has a profile row; B can't read or update A's profile
- [ ] Manual check on iPhone: sign in, close and reopen still signed in, sign out (owner to confirm)
- [x] `tsc --noEmit` and `vitest run` pass
