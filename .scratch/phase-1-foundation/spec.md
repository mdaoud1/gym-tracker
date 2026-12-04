# Spec: Phase 1 — Foundation (scaffold, PWA, auth, schema + RLS)

Status: ready-for-agent

## Problem Statement

I track my lifting in the Notes app and spreadsheets, which is slow to log into mid-workout and impossible to analyse. Before any logging feature can exist, I need an app I can open from my iPhone home screen, sign in to, and trust to keep my data private and in a shape that a future Swift app and Garmin watch app can reuse unchanged.

## Solution

A React + TypeScript PWA that I can run on my laptop and open on my iPhone over home Wi-Fi, add to my home screen, and sign in to with email and password. Behind it, one hosted Supabase project holds the complete v1 schema: every table, constraint and Row Level Security policy the later phases need. Applying the schema migrations to Supabase is the only way to change the database. After this phase the app does nothing useful yet beyond signing in and out, but the database contract is final and tested.

## User Stories

1. As the owner, I want to open the app in Safari on my iPhone over home Wi-Fi, so that I can try it on the device I'll actually use at the gym.
2. As the owner, I want to add the app to my iPhone home screen, so that it opens like a native app.
3. As the owner, I want the home-screen app to open full screen without Safari's address bar, so that I get the whole screen for logging.
4. As the owner, I want a proper app name and icon on my home screen, so that I can find it next to my other apps.
5. As the owner, I want the app's content to respect the iPhone notch and home indicator, so that nothing is hidden behind them.
6. As the owner, I want to sign in with my email and password, so that only I can see my workouts.
7. As the owner, I want to stay signed in after closing and reopening the home-screen app, so that I don't type my password every gym visit.
8. As the owner, I want to sign out, so that I can switch accounts or hand my phone to someone.
9. As the owner, I want a clear error when my email or password is wrong, so that I know why sign-in failed.
10. As the owner, I want a visible loading state while sign-in is in progress, so that I don't tap the button twice.
11. As a signed-out visitor, I want to see only the sign-in screen, so that no part of the app is reachable without an account.
12. As the owner, I want there to be no public sign-up, so that strangers can't create accounts on my backend.
13. As the owner, I want to create accounts for a few invited people myself, so that friends can use the app with their own private data.
14. As an invited user, I want my data invisible to every other user, so that my training log stays private.
15. As an invited user, I want to be unable to modify any other user's data, even with a hand-crafted API request, so that the backend is safe without trusting the client.
16. As any user, I want to read the built-in exercise library, so that I don't have to enter common exercises myself.
17. As any user, I want built-in exercises to be read-only for me, so that nobody can corrupt the shared library.
18. As a user, I want my custom exercises visible only to me, so that my library isn't cluttered by other people's.
19. As a user, I want a custom exercise to be archived rather than deleted when I remove it, so that workouts that used it keep their history.
20. As a user, I want each exercise to record whether it is a compound exercise, so that 1RM history can be kept for compound lifts later.
21. As a user, I want to be able to have several splits but only one active split, so that "Today" always has one rotation to follow.
22. As a user, I want deleting a split to delete its split days and their exercise lists, so that no orphaned plan data remains.
23. As a user, I want deleting a split day to leave my past workouts intact, so that my history never depends on my current plan.
24. As a user, I want at most one workout in progress at a time, so that the app always knows which workout I'm logging into.
25. As a user, I want the in-progress workout to store its timer phase and when that phase started, so that the timer can survive the app being killed.
26. As a user, I want the timer phase restricted to Active or Rest, so that no client can write a nonsense phase.
27. As a user, I want deleting a workout to delete its exercises and sets, so that no orphaned sets remain.
28. As a user, I want every set to have a logged time, so that a set always means something I actually did.
29. As a user, I want weights stored in pounds exactly as I typed them, so that 225 lb is stored as exactly 225.
30. As a user, I want negative weights and zero or negative reps rejected, so that typos can't create impossible sets.
31. As a user, I want RPE limited to 1–10 in half steps, so that RPE values stay meaningful.
32. As a user, I want logging my body weight twice on the same date to replace the earlier entry, so that each day has one body weight.
33. As a user, I want a profile row created automatically when my account is created, so that the app never has to handle a missing profile.
34. As a user, I want my workout and body-weight timestamps stored in UTC, so that times stay correct if I travel or change time zones.
35. As a user, I want to reference only exercises I can see (built-in or my own) in my workouts and splits, so that nobody can point to another user's custom exercise.
36. As the future Swift/Garmin developer, I want the schema defined only by migrations, so that every client reuses one exact contract.
37. As the future Swift/Garmin developer, I want all data access rules enforced in the database, so that a new client can't accidentally bypass them.
38. As the developer, I want the UI to reach Supabase only through repository interfaces in the data layer, so that later phases can swap in fakes for tests and the Swift port maps cleanly.
39. As the developer, I want the database types generated from the schema, so that TypeScript catches column-name mistakes.
40. As the developer, I want an automated test suite that proves RLS and constraints against the real database, so that I can change migrations without silently opening a data leak.
41. As the developer, I want those tests to use dedicated test accounts and clean up after themselves, so that they never touch the owner's real data.
42. As the developer, I want secrets kept in a local env file that is never committed, so that keys can't leak through git.
43. As the developer, I want `tsc --noEmit` and `vitest run` to pass at the end of the phase, so that the next phase starts from a clean baseline.

## Implementation Decisions

**Project shape**
- React + TypeScript (strict) + Vite app, Tailwind CSS, Vitest. No dependencies beyond the CLAUDE.md stack. vite-plugin-pwa provides the manifest and service worker; Supabase JS is the client.
- Three layers from day one, as in CLAUDE.md: `domain` (empty in this phase except shared plain types if needed), `data` (repository interfaces + Supabase implementations), `ui`. The UI never imports the Supabase client.
- Dev server runs with `--host` so the iPhone can reach it over Wi-Fi.

**PWA**
- Manifest: app name and short name ("Gym Tracker" / "Gym"), `display: standalone`, portrait, a dark theme colour, and icons at the sizes iOS and the manifest need (including an apple-touch-icon). Placeholder icons are fine; they get replaced in phase 6.
- iOS meta tags for standalone web-app mode and a status bar style; the layout pads with `env(safe-area-inset-*)`.
- Over plain HTTP on the LAN the service worker won't register. That's expected: Add to Home Screen still works, and full PWA behaviour arrives with HTTPS in phase 7.

**Auth**
- Email + password sign-in and sign-out only. No sign-up screen: the owner and invited people are created from the Supabase dashboard. Public sign-up and email confirmation are turned off in the Supabase project.
- Sessions persist across app restarts (Supabase's default local storage persistence).
- Data layer exposes an auth repository interface: sign in (email, password) → session or a typed error; sign out; get the current session; subscribe to session changes. The UI holds no auth logic beyond calling it.
- App shell: no session → sign-in screen; session → a placeholder home screen showing the signed-in email and a sign-out button.

**Schema (one migration per slice, applied with `supabase db push`)**
All ids UUID, all timestamps `timestamptz`, all weights `numeric(6,2)` in pounds with a `>= 0` check (ADR-0001). Ownership is through `user_id` / `owner_id` referencing the auth user.
- `profiles`: id = auth user id. Created by a trigger on auth user creation.
- `exercises`: owner_id (null = built-in), name, primary_muscles text[], equipment, image_url, instructions, is_compound boolean (default false), archived_at (null = active).
- `splits`: user_id, name, is_active. Partial unique index: at most one active split per user.
- `split_days`: split_id (cascade on split delete), name, position.
- `split_day_exercises`: split_day_id (cascade), exercise_id (restrict), position, target_sets, target_reps.
- `workouts`: user_id, split_day_id (nullable, set null on split day delete), started_at, ended_at (null = in progress), timer_phase (check: 'active' or 'rest'), phase_started_at, active_seconds, rest_seconds (both integer >= 0, default 0), notes. Partial unique index: at most one in-progress workout per user.
- `workout_exercises`: workout_id (cascade), exercise_id (restrict), position.
- `sets`: workout_exercise_id (cascade), set_number, weight_lb (>= 0), reps (> 0), rpe (nullable, 1–10 in steps of 0.5), is_warmup (default false), completed_at (not null).
- `body_weights`: user_id, measured_on date, weight_lb (> 0). Unique (user_id, measured_on); the data layer replaces a same-date entry with an upsert on that key.
- Exercise rows are never hard-deleted by clients once referenced: the restrict foreign keys enforce this, and "delete" in the app sets archived_at.

**API grants**
- The project does not auto-grant new tables to the Data API. Every migration explicitly grants table privileges to the `authenticated` role only (never `anon`) and enables RLS on each table it creates. The contract tests confirm a signed-out client can read nothing.

**Row Level Security (enabled on every table)**
- `profiles`: a user can read and update only their own row.
- `exercises`: anyone signed in can read built-ins (owner_id null) and their own customs; insert, update and delete only rows they own; built-ins are never writable by clients.
- `splits`, `workouts`, `body_weights`: full access only where user_id = the signed-in user.
- Child tables (`split_days`, `split_day_exercises`, `workout_exercises`, `sets`): access only when the parent chain leads to a row owned by the signed-in user.
- Rows that reference an exercise (`split_day_exercises`, `workout_exercises`) may only reference an exercise the user can read.

**Tooling**
- Supabase CLI (dev tool, not an app dependency) links the hosted project, pushes migrations and generates the TypeScript database types, which the data layer uses.
- Secrets live in an env file that is never committed: the Supabase URL and anon key for the app, plus two test-account credentials for the contract tests. A `.gitignore` covers it along with `node_modules` and build output.

## Testing Decisions

- Good tests here check behaviour visible from outside the database: what a signed-in user can and cannot read or write, and which writes the constraints reject. They never assert on policy names, SQL text or table internals.
- **One automated seam: the database contract.** A Vitest integration suite uses the Supabase JS client against the one hosted project, signed in as two dedicated test accounts (user A and user B, created in the dashboard). It covers:
  - Isolation: for every user-owned table, user B can neither read nor modify user A's rows, including child rows reached through another user's parent.
  - Built-in exercises: readable by both, not insertable/updatable/deletable by either.
  - Custom exercises: visible only to their owner; another user can't reference one from a workout or split day.
  - Constraints: second in-progress workout rejected; second active split rejected; invalid timer phase rejected; negative weight, zero reps, out-of-range or non-half-step RPE rejected; set without a logged time rejected; same-date body weight upsert leaves one row with the new value; deleting a workout removes its sets; deleting a split day leaves the workout with no split day; deleting a referenced exercise is refused.
  - Profile trigger: each test account has a profile row.
- The tests create only rows owned by the test accounts and delete them afterwards, so the owner's data is never touched. Built-in exercise fixtures that tests need are created and removed with a privileged step only if unavoidable. Prefer asserting on an empty built-in read where possible, since seeding is phase 3.
- The auth repository is exercised by the contract suite's real sign-ins. It gets no separate unit tests in this phase.
- No prior art exists in the repo; this suite sets the pattern for later data-layer tests.
- Manual check on the iPhone: open over Wi-Fi, Add to Home Screen, launches full screen with the right name and icon, sign in, close and reopen still signed in, sign out.
- Phase is done when `tsc --noEmit` and `vitest run` pass and the manual check succeeds.

## Out of Scope

- Any domain logic (PRs, timer math, last time, heaviest ever): phase 2.
- Seeding the exercise library, image storage bucket, and every screen except sign-in and the placeholder home: phases 3–5.
- In-app sign-up, password reset and email confirmation flows.
- Final icons and visual design (phase 6) and deploying to Vercel (phase 7).
- Everything in CLAUDE.md's "Out of scope for v1".

## Further Notes

- The owner has to do a few interactive steps: create the Supabase project, run the CLI login and link, create the owner and two test accounts in the dashboard, turn off public sign-up and email confirmation, and fill in the env file. The agent should pause and list these, not try to work around them.
- Vocabulary follows GLOSSARY.md (Workout, Split, Split day, Set, Body weight, Phase). Weights are pounds-only per ADR-0001.
